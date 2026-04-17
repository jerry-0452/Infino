import { create } from 'zustand';

export type CallMode = 'audio' | 'video';
export type CallStage = 'idle' | 'outgoing' | 'incoming' | 'active';

type IncomingCall = {
  callId: string;
  chatId: string;
  mode: CallMode;
  callerId: string;
  callerName?: string;
  expiresAt?: number;
};

interface CallStoreState {
  stage: CallStage;
  callId: string | null;
  chatId: string | null;
  mode: CallMode;
  incoming: IncomingCall | null;
  participants: string[];
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  isMuted: boolean;
  isCameraOff: boolean;
  minimized: boolean;
  ongoingByChat: Record<string, { callId: string; mode?: CallMode; active: boolean; initiatorId?: string }>;
  speakerScores: Record<string, number>;
  cameraStateByUser: Record<string, boolean>;
  screenSharerId: string | null;
  screenShareStream: MediaStream | null;
  isScreenSharing: boolean;
  setIncoming: (incoming: IncomingCall | null) => void;
  startOutgoing: (payload: { callId: string; chatId: string; mode: CallMode; participants?: string[] }) => void;
  activateCall: (payload: { callId: string; chatId: string; mode: CallMode; participants?: string[] }) => void;
  setParticipants: (participants: string[]) => void;
  setLocalStream: (stream: MediaStream | null) => void;
  upsertRemoteStream: (userId: string, stream: MediaStream) => void;
  removeRemoteStream: (userId: string) => void;
  setMuted: (muted: boolean) => void;
  setCameraOff: (off: boolean) => void;
  setMinimized: (minimized: boolean) => void;
  setOngoingForChat: (chatId: string, payload: { callId: string; mode?: CallMode; active: boolean; initiatorId?: string }) => void;
  setSpeakerScore: (userId: string, score: number) => void;
  clearSpeakerScores: () => void;
  setCameraState: (userId: string, isCameraOn: boolean) => void;
  clearCameraState: () => void;
  setScreenSharer: (userId: string | null) => void;
  setScreenShareStream: (stream: MediaStream | null) => void;
  setIsScreenSharing: (isSharing: boolean) => void;
  resetCall: () => void;
}

const initialState = {
  stage: 'idle' as CallStage,
  callId: null,
  chatId: null,
  mode: 'video' as CallMode,
  incoming: null,
  participants: [],
  localStream: null,
  remoteStreams: {},
  isMuted: false,
  isCameraOff: false,
  minimized: false,
  ongoingByChat: {},
  speakerScores: {},
  cameraStateByUser: {},
  screenSharerId: null,
  screenShareStream: null,
  isScreenSharing: false
};

export const useCallStore = create<CallStoreState>((set, get) => ({
  ...initialState,
  setIncoming: (incoming) => set({ incoming, stage: incoming ? 'incoming' : get().stage }),
  startOutgoing: ({ callId, chatId, mode, participants }) =>
    set({
      stage: 'outgoing',
      callId,
      chatId,
      mode,
      participants: participants || [],
      incoming: null
    }),
  activateCall: ({ callId, chatId, mode, participants }) =>
    set({
      stage: 'active',
      callId,
      chatId,
      mode,
      participants: participants || get().participants,
      incoming: null
    }),
  setParticipants: (participants) => set({ participants }),
  setLocalStream: (stream) => set({ localStream: stream }),
  upsertRemoteStream: (userId, stream) =>
    set((state) => ({ remoteStreams: { ...state.remoteStreams, [userId]: stream } })),
  removeRemoteStream: (userId) =>
    set((state) => {
      const clone = { ...state.remoteStreams };
      delete clone[userId];
      return { remoteStreams: clone };
    }),
  setMuted: (isMuted) => set({ isMuted }),
  setCameraOff: (isCameraOff) => set({ isCameraOff }),
  setMinimized: (minimized) => set({ minimized }),
  setOngoingForChat: (chatId, payload) =>
    set((state) => ({
      ongoingByChat: {
        ...state.ongoingByChat,
        [chatId]: payload
      }
    })),
  setSpeakerScore: (userId, score) =>
    set((state) => ({
      speakerScores: {
        ...state.speakerScores,
        [userId]: score
      }
    })),
  clearSpeakerScores: () => set({ speakerScores: {} }),
  setCameraState: (userId, isCameraOn) =>
    set((state) => ({
      cameraStateByUser: {
        ...state.cameraStateByUser,
        [userId]: isCameraOn
      }
    })),
  clearCameraState: () => set({ cameraStateByUser: {} }),
  setScreenSharer: (userId) => set({ screenSharerId: userId }),
  setScreenShareStream: (stream) => set({ screenShareStream: stream }),
  setIsScreenSharing: (isScreenSharing) => set({ isScreenSharing }),
  resetCall: () => {
    const current = get();
    current.localStream?.getTracks().forEach((track) => track.stop());
    current.screenShareStream?.getTracks().forEach((track) => track.stop());
    Object.values(current.remoteStreams).forEach((stream) => {
      stream.getTracks().forEach((track) => track.stop());
    });
    set({
      ...initialState,
      ongoingByChat: current.ongoingByChat,
      speakerScores: {},
      cameraStateByUser: {},
      screenSharerId: null,
      screenShareStream: null,
      isScreenSharing: false
    });
  }
}));
