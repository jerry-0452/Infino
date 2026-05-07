import { useCallback, useEffect, useRef } from 'react';
import { getSocket } from '../services/socket';
import { useAuthStore } from '../store/authStore';
import { useCallStore } from '../store/callStore';
import type { CallMode } from '../store/callStore';
import { useChatStore } from '../store/chatStore';
import { useToastStore } from '../store/toastStore';
import { useMediasoupCall } from './useMediasoupCall';

const checkIsGroup = (targetChatId: string) => {
  const currentChats = useChatStore.getState().chats;
  const chat = currentChats.find((c: any) => String(c._id) === String(targetChatId));
  return chat ? (chat.type === 'GROUP' || (chat.members && chat.members.length > 2)) : false;
};

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]
};

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
  sampleRate: 48000,
  sampleSize: 16
};

const optimizeAudioSender = async (sender: RTCRtpSender | null | undefined) => {
  if (!sender) return;
  const params = sender.getParameters();
  if (!params.encodings || params.encodings.length === 0) {
    params.encodings = [{}];
  }

  const [encoding] = params.encodings;
  encoding.maxBitrate = 64000; // 64kbps keeps voice clear and stable.
  (encoding as any).dtx = 'enabled'; // Discontinuous transmission for cleaner silence handling.

  if (!params.degradationPreference) {
    params.degradationPreference = 'maintain-framerate';
  }

  await sender.setParameters(params).catch(() => undefined);
};

const ringForSeconds = (seconds = 40) => {
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  let stopped = false;
  const startAt = Date.now();

  const playBeat = () => {
    if (stopped || Date.now() - startAt > seconds * 1000) return;
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, audioContext.currentTime);
    gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, audioContext.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(audioContext.destination);
    osc.start();
    osc.stop(audioContext.currentTime + 0.36);
    window.setTimeout(playBeat, 900);
  };
  playBeat();

  return () => {
    stopped = true;
    audioContext.close().catch(() => undefined);
  };
};

export const useRtcCall = () => {
  const socket = getSocket();
  const { user } = useAuthStore();
  const { addToast } = useToastStore();
  const {
    stage,
    callId,
    chatId,
    mode,
    participants,
    localStream,
    isMuted,
    isCameraOff,
    incoming,
    minimized,
    remoteStreams,
    ongoingByChat,
    setIncoming,
    startOutgoing,
    activateCall,
    setParticipants,
    setLocalStream,
    upsertRemoteStream,
    removeRemoteStream,
    setMuted,
    setCameraOff,
    setMinimized,
    setOngoingForChat,
    setSpeakerScore,
    clearSpeakerScores,
    setCameraState,
    clearCameraState,
    resetCall
  } = useCallStore();

  const { joinGroupCall, leaveCall: leaveSfuCall } = useMediasoupCall();

  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const stopRingingRef = useRef<null | (() => void)>(null);
  const localNotificationRef = useRef<Notification | null>(null);

  const cleanupPeer = useCallback((targetUserId: string) => {
    const peer = peersRef.current.get(targetUserId);
    if (peer) {
      peer.onicecandidate = null;
      peer.ontrack = null;
      peer.onconnectionstatechange = null;
      peer.close();
      peersRef.current.delete(targetUserId);
    }
    pendingCandidatesRef.current.delete(targetUserId);
    removeRemoteStream(targetUserId);
  }, [removeRemoteStream]);

  const ensureLocalStream = useCallback(async (targetMode: CallMode) => {
    if (localStream) return localStream;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: AUDIO_CONSTRAINTS,
      video: targetMode === 'video'
    });
    setLocalStream(stream);
    return stream;
  }, [localStream, setLocalStream]);

  const createPeerConnection = useCallback(async (targetUserId: string) => {
    if (!callId || !chatId || !user?._id) return null;
    if (peersRef.current.has(targetUserId)) return peersRef.current.get(targetUserId)!;

    const peer = new RTCPeerConnection(RTC_CONFIG);
    peersRef.current.set(targetUserId, peer);

    const stream = localStream || (await ensureLocalStream(mode));
    stream.getTracks().forEach((track) => peer.addTrack(track, stream));

    const audioSender = peer.getSenders().find((sender) => sender.track?.kind === 'audio');
    await optimizeAudioSender(audioSender);

    peer.onicecandidate = (event) => {
      if (!event.candidate) return;
      socket.emit('webrtc:ice-candidate', {
        callId,
        targetUserId,
        candidate: event.candidate.toJSON()
      });
    };

    peer.ontrack = (event) => {
      const [streamFromPeer] = event.streams;
      if (streamFromPeer) upsertRemoteStream(targetUserId, streamFromPeer);
    };

    peer.onconnectionstatechange = () => {
      if (['failed', 'disconnected', 'closed'].includes(peer.connectionState)) {
        cleanupPeer(targetUserId);
      }
    };

    const pending = pendingCandidatesRef.current.get(targetUserId) || [];
    for (const candidate of pending) {
      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale candidate
      }
    }
    pendingCandidatesRef.current.delete(targetUserId);

    return peer;
  }, [callId, chatId, user?._id, localStream, ensureLocalStream, mode, socket, upsertRemoteStream, cleanupPeer]);

  const sendOfferTo = useCallback(async (targetUserId: string) => {
    const pc = await createPeerConnection(targetUserId);
    if (!pc || !callId) return;
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: mode === 'video'
    });
    await pc.setLocalDescription(offer);
    socket.emit('webrtc:offer', {
      callId,
      targetUserId,
      sdp: offer
    });
  }, [createPeerConnection, callId, mode, socket]);

  const startCall = useCallback(async (targetChatId: string, targetMode: CallMode) => {
    try {
      await ensureLocalStream(targetMode);
      setMuted(false);
      setCameraOff(targetMode !== 'video');
      if (user?._id) setCameraState(user._id, targetMode === 'video');
      setMinimized(false);
      socket.emit('call:start', { chatId: targetChatId, mode: targetMode });
    } catch (err) {
      addToast({ type: 'error', title: 'Device error', message: 'Mic/Camera permission denied.' });
    }
  }, [ensureLocalStream, socket, addToast, setMuted, setCameraOff, setMinimized, setCameraState, user?._id]);

  const acceptIncoming = useCallback(async () => {
    if (!incoming) return;
    try {
      localNotificationRef.current?.close();
      localNotificationRef.current = null;
      await ensureLocalStream(incoming.mode);
      setMuted(false);
      setCameraOff(incoming.mode !== 'video');
      if (user?._id) setCameraState(user._id, incoming.mode === 'video');
      setMinimized(false);
      activateCall({
        callId: incoming.callId,
        chatId: incoming.chatId,
        mode: incoming.mode,
        participants: [user?._id].filter(Boolean) as string[]
      });
      
      const stream = useCallStore.getState().localStream;
      if (checkIsGroup(incoming.chatId) && stream) {
        joinGroupCall(incoming.callId, stream);
      }
      
      socket.emit('call:accept', { callId: incoming.callId });
    } catch {
      addToast({ type: 'error', title: 'Call failed', message: 'Unable to access microphone/camera.' });
    }
  }, [incoming, ensureLocalStream, activateCall, socket, user?._id, addToast, setMuted, setCameraOff, setMinimized, setCameraState]);

  const declineIncoming = useCallback(() => {
    if (!incoming) return;
    localNotificationRef.current?.close();
    localNotificationRef.current = null;
    socket.emit('call:decline', { callId: incoming.callId, reason: 'declined' });
    setIncoming(null);
  }, [incoming, socket, setIncoming]);

  const joinOngoingCall = useCallback(async (callPayload: { callId: string; chatId: string; mode?: CallMode }) => {
    try {
      const targetMode = callPayload.mode || 'video';
      await ensureLocalStream(targetMode);
      setMuted(false);
      setCameraOff(targetMode !== 'video');
      if (user?._id) setCameraState(user._id, targetMode === 'video');
      setMinimized(false);
      activateCall({
        callId: callPayload.callId,
        chatId: callPayload.chatId,
        mode: targetMode,
        participants: [user?._id].filter(Boolean) as string[]
      });

      const stream = useCallStore.getState().localStream;
      if (checkIsGroup(callPayload.chatId) && stream) {
        joinGroupCall(callPayload.callId, stream);
      }

      socket.emit('call:accept', { callId: callPayload.callId });
    } catch {
      addToast({ type: 'error', title: 'Join failed', message: 'Could not join this ongoing call.' });
    }
  }, [ensureLocalStream, activateCall, socket, user?._id, addToast, setMuted, setCameraOff, setMinimized, setCameraState]);

  const endCall = useCallback(() => {
    if (callId) socket.emit('call:end', { callId, chatId });
    peersRef.current.forEach((_peer, targetUserId) => cleanupPeer(targetUserId));
    leaveSfuCall();
    resetCall();
  }, [callId, chatId, socket, resetCall, cleanupPeer, leaveSfuCall]);

  const leaveCall = useCallback(() => {
    if (callId) socket.emit('call:leave', { callId });
    peersRef.current.forEach((_peer, targetUserId) => cleanupPeer(targetUserId));
    leaveSfuCall();
    resetCall();
  }, [callId, socket, resetCall, cleanupPeer, leaveSfuCall]);

  const toggleMute = useCallback(() => {
    if (!localStream) return;
    const next = !isMuted;
    localStream.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  }, [localStream, isMuted, setMuted]);

  const toggleCamera = useCallback(() => {
    if (!localStream) return;
    const next = !isCameraOff;
    localStream.getVideoTracks().forEach((track) => {
      track.enabled = !next;
    });
    setCameraOff(next);
    if (callId && user?._id) {
      const isCameraOn = !next;
      setCameraState(user._id, isCameraOn);
      socket.emit('call:camera_state', { callId, isCameraOn });
    }
  }, [localStream, isCameraOff, setCameraOff, callId, socket, user?._id, setCameraState]);
 


  useEffect(() => {
    if (stage !== 'active') {
      clearSpeakerScores();
      return;
    }

    const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextCtor) return;

    const audioContext = new AudioContextCtor();
    const analyzers: Array<{ userId: string; analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }> = [];

    const registerStream = (userId: string, stream: MediaStream | null) => {
      if (!stream) return;
      const hasEnabledAudio = stream.getAudioTracks().some((track) => track.enabled);
      if (!hasEnabledAudio) return;
      try {
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyzers.push({ userId, analyser, data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)) });
      } catch {
        // ignore stream analyze failures
      }
    };

    registerStream(String(user?._id || 'local'), localStream);
    Object.entries(remoteStreams).forEach(([remoteUserId, stream]) => registerStream(remoteUserId, stream));

    const intervalId = window.setInterval(() => {
      analyzers.forEach(({ userId, analyser, data }) => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((acc, value) => acc + value, 0) / Math.max(data.length, 1);
        setSpeakerScore(userId, avg);
      });
    }, 180);

    return () => {
      window.clearInterval(intervalId);
      audioContext.close().catch(() => undefined);
      clearSpeakerScores();
    };
  }, [stage, localStream, remoteStreams, user?._id, setSpeakerScore, clearSpeakerScores]);

  useEffect(() => {
    if (!socket || !user?._id) return;

    const onCallIncoming = (payload: any) => {
      const callerId = String(payload?.callerId || '');
      if (callerId === String(user._id)) return;
      if (stage === 'outgoing' && String(chatId || '') === String(payload?.chatId || '')) return;
      if (stage === 'active' && String(callId || '') === String(payload?.callId || '')) return;
      stopRingingRef.current?.();
      stopRingingRef.current = ringForSeconds(40);
      setIncoming({
        callId: payload.callId,
        chatId: payload.chatId,
        mode: payload.mode === 'audio' ? 'audio' : 'video',
        callerId: payload.callerId,
        callerName: payload.callerName || payload.callerId,
        expiresAt: payload.expiresAt
      });
      if (
        'Notification' in window &&
        Notification.permission === 'granted' &&
        (document.visibilityState !== 'visible' || !document.hasFocus())
      ) {
        try {
          localNotificationRef.current?.close();
          localNotificationRef.current = new Notification(`Incoming ${payload.mode || 'video'} call`, {
            body: `${payload.callerName || 'Someone'} is calling you on Infino`,
            icon: '/favicon.svg',
            tag: `call-${payload.callId}`,
            requireInteraction: true
          });
          localNotificationRef.current.onclick = () => {
            window.focus();
            window.location.hash = `#/chats/${payload.chatId}`;
            localNotificationRef.current?.close();
            localNotificationRef.current = null;
          };
        } catch {
          // notification failure ignored
        }
      }
      addToast({
        type: 'info',
        title: 'Incoming call',
        message: `${payload.callerName || 'Someone'} is calling (${payload.mode || 'video'})`
      });
    };

    const onCallStarted = (payload: any) => {
      startOutgoing({
        callId: payload.callId,
        chatId: payload.chatId,
        mode: payload.mode === 'audio' ? 'audio' : 'video',
        participants: payload.participants || [user._id]
      });
      if (Array.isArray(payload.offlineMembers) && payload.offlineMembers.length > 0) {
        addToast({
          type: 'warning',
          title: 'Some members are offline',
          message: `${payload.offlineMembers.length} participant(s) are currently offline or inactive.`
        });
      }
    };

    const onCallJoined = (payload: any) => {
      stopRingingRef.current?.();
      stopRingingRef.current = null;
      activateCall({
        callId: payload.callId,
        chatId: payload.chatId,
        mode: payload.mode === 'audio' ? 'audio' : 'video',
        participants: payload.participants || []
      });
      const participantsFromPayload = payload.participants || [];
      participantsFromPayload.forEach((participantId: string) => {
        const isSelf = String(participantId) === String(user._id);
        setCameraState(participantId, isSelf ? payload.mode === 'video' : payload.mode === 'video');
      });
    };

    const onParticipantJoined = async (payload: any) => {
      const joinedUserId = String(payload.userId || '');
      if (!joinedUserId || joinedUserId === user._id) return;
      
      const currentParticipants = useCallStore.getState().participants;
      const newParticipants = Array.from(new Set([...currentParticipants, joinedUserId]));
      setParticipants(newParticipants);
      setCameraState(joinedUserId, mode === 'video');
      
      const currentStage = useCallStore.getState().stage;
      const targetChatId = chatId || payload.chatId;
      const targetCallId = callId || payload.callId;

      if (currentStage === 'outgoing') {
        activateCall({
          callId: targetCallId,
          chatId: targetChatId,
          mode: mode || payload.mode || 'video',
          participants: newParticipants
        });
        
        if (checkIsGroup(targetChatId)) {
          const stream = useCallStore.getState().localStream;
          if (stream) joinGroupCall(targetCallId, stream);
        } else {
          await sendOfferTo(joinedUserId);
        }
      } else if (currentStage === 'active') {
        if (!checkIsGroup(targetChatId!)) {
          await sendOfferTo(joinedUserId);
        }
      }
    };

    const onParticipantLeft = (payload: any) => {
      const leftUserId = String(payload.userId || '');
      cleanupPeer(leftUserId);
      setParticipants(useCallStore.getState().participants.filter((id) => id !== leftUserId));
      setCameraState(leftUserId, false);
    };

    const onCallEnded = () => {
      stopRingingRef.current?.();
      stopRingingRef.current = null;
      localNotificationRef.current?.close();
      localNotificationRef.current = null;
      peersRef.current.forEach((_peer, targetUserId) => cleanupPeer(targetUserId));
      clearCameraState();
      resetCall();
      addToast({ type: 'info', title: 'Call ended', message: 'The call has ended.' });
    };

    const onCallDeclined = (payload: any) => {
      addToast({ type: 'warning', title: 'Call declined', message: `${payload.userName || payload.userId} declined the call.` });
    };

    const onAlreadyOngoing = (payload: any) => {
      setOngoingForChat(payload.chatId, { callId: payload.callId, mode: payload.mode, active: true });
      joinOngoingCall({ callId: payload.callId, chatId: payload.chatId, mode: payload.mode });
    };

    const onOngoing = (payload: any) => {
      setOngoingForChat(payload.chatId, {
        callId: payload.callId,
        mode: payload.mode,
        active: !!payload.active,
        initiatorId: payload.initiatorId
      });
    };

    const onOffer = async (payload: any) => {
      const fromUserId = String(payload.fromUserId || '');
      const pc = await createPeerConnection(fromUserId);
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc:answer', {
        callId: payload.callId,
        targetUserId: fromUserId,
        sdp: answer
      });
    };

    const onAnswer = async (payload: any) => {
      const fromUserId = String(payload.fromUserId || '');
      const pc = peersRef.current.get(fromUserId);
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
    };

    const onIceCandidate = async (payload: any) => {
      const fromUserId = String(payload.fromUserId || '');
      const candidate = payload.candidate as RTCIceCandidateInit;
      const pc = peersRef.current.get(fromUserId);
      if (!pc) {
        const pending = pendingCandidatesRef.current.get(fromUserId) || [];
        pending.push(candidate);
        pendingCandidatesRef.current.set(fromUserId, pending);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore
      }
    };

    const onCameraState = (payload: any) => {
      const targetUserId = String(payload.userId || '');
      if (!targetUserId) return;
      setCameraState(targetUserId, !!payload.isCameraOn);
    };
    
    const onMemberBusy = (payload: any) => {
      addToast({
        type: 'warning',
        title: 'User Busy',
        message: `${payload.userName || 'Member'} is already on another call.`
      });
    };



    socket.on('call:incoming', onCallIncoming);
    socket.on('call:started', onCallStarted);
    socket.on('call:joined', onCallJoined);
    socket.on('call:participant_joined', onParticipantJoined);
    socket.on('call:participant_left', onParticipantLeft);
    socket.on('call:ended', onCallEnded);
    socket.on('call:declined', onCallDeclined);
    socket.on('call:already_ongoing', onAlreadyOngoing);
    socket.on('call:ongoing', onOngoing);
    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onIceCandidate);
    socket.on('call:camera_state', onCameraState);
    socket.on('call:member_busy', onMemberBusy);

    return () => {
      socket.off('call:incoming', onCallIncoming);
      socket.off('call:started', onCallStarted);
      socket.off('call:joined', onCallJoined);
      socket.off('call:participant_joined', onParticipantJoined);
      socket.off('call:participant_left', onParticipantLeft);
      socket.off('call:ended', onCallEnded);
      socket.off('call:declined', onCallDeclined);
      socket.off('call:already_ongoing', onAlreadyOngoing);
      socket.off('call:ongoing', onOngoing);
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice-candidate', onIceCandidate);
      socket.off('call:camera_state', onCameraState);
      socket.off('call:member_busy', onMemberBusy);
    };
  }, [
    socket,
    user?._id,
    addToast,
    startOutgoing,
    activateCall,
    setParticipants,
    setIncoming,
    resetCall,
    createPeerConnection,
    sendOfferTo,
    cleanupPeer,
    participants,
    joinOngoingCall,
    setOngoingForChat,
    stage,
    chatId,
    callId
  ]);

  useEffect(() => {
    if (!socket || !user?._id || !user) return;

    const setupRtcUser = () => {
      const authStorage = localStorage.getItem('infino-auth-storage');
      let token = localStorage.getItem('token') || '';
      let orgId: string | null = null;
      if (authStorage) {
        try {
          const parsed = JSON.parse(authStorage);
          if (parsed?.state?.token) token = parsed.state.token;
          if (parsed?.state?.currentOrg) {
            orgId = typeof parsed.state.currentOrg === 'string' ? parsed.state.currentOrg : parsed.state.currentOrg._id;
          }
        } catch {
          // ignore
        }
      }
      if (token) socket.emit('join', { userId: user._id, token });
      if (orgId) socket.emit('join-org', orgId);
    };

    // Initial setup
    setupRtcUser();

    // Re-setup on reconnection
    socket.on('connect', setupRtcUser);

    return () => {
      socket.off('connect', setupRtcUser);
    };
  }, [socket, user?._id]);

  useEffect(() => {
    const onStart = (event: Event) => {
      const detail = (event as CustomEvent<{ chatId: string; mode: CallMode }>).detail;
      if (!detail?.chatId) return;
      startCall(detail.chatId, detail.mode || 'video');
    };
    const onJoin = (event: Event) => {
      const detail = (event as CustomEvent<{ callId: string; chatId: string; mode?: CallMode }>).detail;
      if (!detail?.callId || !detail?.chatId) return;
      joinOngoingCall(detail);
    };
    const onAccept = () => acceptIncoming();
    const onDecline = () => declineIncoming();
    const onToggleMute = () => toggleMute();
    const onToggleCamera = () => toggleCamera();

    const onEnd = () => {
      if (useCallStore.getState().stage === 'active') leaveCall();
      else endCall();
    };

    window.addEventListener('infino:start-call', onStart as EventListener);
    window.addEventListener('infino:join-call', onJoin as EventListener);
    window.addEventListener('infino:accept-call', onAccept);
    window.addEventListener('infino:decline-call', onDecline);
    window.addEventListener('infino:toggle-mute', onToggleMute);
    window.addEventListener('infino:toggle-camera', onToggleCamera);
    window.addEventListener('infino:end-call', onEnd);

    return () => {
      window.removeEventListener('infino:start-call', onStart as EventListener);
      window.removeEventListener('infino:join-call', onJoin as EventListener);
      window.removeEventListener('infino:accept-call', onAccept);
      window.removeEventListener('infino:decline-call', onDecline);
      window.removeEventListener('infino:toggle-mute', onToggleMute);
      window.removeEventListener('infino:toggle-camera', onToggleCamera);
      window.removeEventListener('infino:end-call', onEnd);
    };
  }, [startCall, joinOngoingCall, acceptIncoming, declineIncoming, toggleMute, toggleCamera, leaveCall, endCall]);

  // Prevent accidental refresh during an active call
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (stage === 'active' || stage === 'outgoing') {
        const message = "Your call will be disconnected if you leave or refresh. Are you sure?";
        e.preventDefault();
        e.returnValue = message;
        return message;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [stage]);

  return {
    stage,
    callId,
    chatId,
    mode,
    participants,
    localStream,
    remoteStreams,
    incoming,
    isMuted,
    isCameraOff,
    minimized,
    ongoingByChat,
    startCall,
    acceptIncoming,
    declineIncoming,
    endCall,
    leaveCall,
    toggleMute,
    toggleCamera,
    setMinimized,
    joinOngoingCall
  };
};
