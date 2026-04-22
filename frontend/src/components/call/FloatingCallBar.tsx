import { Mic, MicOff, PhoneOff, Video, VideoOff, Minimize2, Maximize2, MonitorUp, MonitorOff } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { useMemo, useState, useRef, useEffect } from 'react';
import { useCallStore } from '../../store/callStore';
import { cn } from '../../utils/cn';

const resolveName = (chat: any, userId?: string) => {
  if (!chat) return 'Call';
  if (chat.type === 'GROUP') return chat.name || 'Group call';
  const other = (chat.members || []).find((m: any) => String(m._id || m) !== String(userId || ''));
  if (other?.firstName) return `${other.firstName} ${other.lastName}`;
  return 'Direct call';
};

const resolveMember = (chat: any, userId: string) => {
  if (!chat?.members) return null;
  return chat.members.find((m: any) => String(m._id || m) === String(userId));
};

const memberDisplayName = (chat: any, userId: string) => {
  const member = resolveMember(chat, userId);
  if (member?.firstName) return `${member.firstName} ${member.lastName || ''}`.trim();
  return 'Participant';
};

const memberAvatar = (chat: any, userId: string, fallbackName?: string) => {
  const member = resolveMember(chat, userId);
  if (member && typeof member === 'object' && (member as any).avatarUrl) return (member as any).avatarUrl;
  
  // Robust seed generation for initials
  let seed = fallbackName || 'User';
  if (member && typeof member === 'object') {
    const fn = (member as any).firstName || '';
    const ln = (member as any).lastName || '';
    seed = `${fn} ${ln}`.trim() || fallbackName || 'User';
  } else if (userId && userId !== 'local' && !fallbackName) {
    seed = userId;
  }
  
  // Using a premium palette and ensuring smooth rendering
  return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(seed)}&backgroundColor=0d1117,1e293b,3b82f6&fontFamily=serif&fontSize=42&fontWeight=700&radius=50`;
};

export const FloatingCallBar = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();
  const { chats } = useChatStore();
  const {
    stage,
    chatId,
    incoming,
    mode,
    localStream,
    remoteStreams,
    speakerScores,
    cameraStateByUser,
    participants,
    isMuted,
    isCameraOff,
    minimized,
    setMinimized,
    isScreenSharing,
    screenSharerId
  } = useCallStore();

  const [pos, setPos] = useState({ x: 90, y: 20 }); // bottom-4 left-24 approx
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number } | null>(null);
  const [pipPos, setPipPos] = useState({ x: 0, y: 0 });
  const [pipDragging, setPipDragging] = useState(false);
  const pipDragRef = useRef<{ startX: number; startY: number } | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [swapped, setSwapped] = useState(false);

  const onMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return; // Don't drag if clicking buttons
    setIsDragging(true);
    dragRef.current = { startX: e.clientX - pos.x, startY: e.clientY - pos.y };
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (isDragging && dragRef.current) {
        const newX = e.clientX - dragRef.current.startX;
        const newY = e.clientY - dragRef.current.startY;
        
        // Boundaries to keep it on screen
        const boundedX = Math.max(10, Math.min(window.innerWidth - 330, newX));
        const boundedY = Math.max(10, Math.min(window.innerHeight - 100, newY));
        
        setPos({ x: boundedX, y: boundedY });
      }
      if (pipDragging && pipDragRef.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        // Constrain within the video container roughly
        const newX = Math.max(0, Math.min(rect.width - 160, e.clientX - pipDragRef.current.startX));
        const newY = Math.max(0, Math.min(rect.height - 90, e.clientY - pipDragRef.current.startY));
        setPipPos({ x: newX, y: newY });
      }
    };
    const onMouseUp = () => {
      setIsDragging(false);
      dragRef.current = null;
      setPipDragging(false);
      pipDragRef.current = null;
    };
    if (isDragging || pipDragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging, pipDragging]);

  // Reset position on new call
  useEffect(() => {
    if (stage !== 'idle' || incoming) {
      // Center it vertically and horizontally by default for best visibility
      const barHeight = mode === 'audio' ? 420 : 580;
      const barWidth = mode === 'audio' ? 400 : 600;
      
      const defaultY = (window.innerHeight - barHeight) / 2;
      const defaultX = (window.innerWidth - barWidth) / 2;
      
      setPos({ 
        x: Math.max(20, defaultX), 
        y: Math.max(60, defaultY) 
      });
    }
  }, [stage === 'idle', !!incoming, mode]);

  const activeChat = useMemo(() => chats.find((c: any) => String(c._id) === String(chatId)), [chats, chatId]);
  const title = resolveName(activeChat, user?._id);
  const remoteCount = Object.keys(remoteStreams).length;
  const sortedRemoteStreams = useMemo(
    () =>
      Object.entries(remoteStreams).sort(
        ([aUserId], [bUserId]) => (speakerScores[bUserId] || 0) - (speakerScores[aUserId] || 0)
      ),
    [remoteStreams, speakerScores]
  );
  const topSpeakerId = useMemo(() => {
    const ranked = [
      { id: String(user?._id || 'local'), score: speakerScores[String(user?._id || 'local')] || 0 },
      ...Object.keys(remoteStreams).map((uid) => ({ id: uid, score: speakerScores[uid] || 0 }))
    ].sort((a, b) => b.score - a.score);
    return ranked[0]?.score > 25 ? ranked[0]?.id : null;
  }, [speakerScores, remoteStreams, user?._id]);
  const primaryRemoteId = useMemo(() => {
    if (sortedRemoteStreams.length > 0) return String(sortedRemoteStreams[0][0]);
    const others = (participants || []).filter((id) => String(id) !== String(user?._id || ''));
    return others.length > 0 ? String(others[0]) : null;
  }, [sortedRemoteStreams, participants, user?._id]);

  if (stage === 'idle' && !incoming) return null;

  return (
    <>
      {incoming && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="w-full max-w-sm rounded-[32px] border border-white/10 bg-slate-900/80 backdrop-blur-2xl shadow-[0_32px_64px_rgba(0,0,0,0.5)] p-8 text-center text-white ring-1 ring-white/10">
            <div className="relative mb-6">
              <div className="absolute inset-0 bg-blue-500 blur-3xl opacity-20 animate-pulse" />
              <div className="relative w-24 h-24 rounded-full border-2 border-blue-500/50 overflow-hidden mx-auto shadow-2xl p-0.5">
                <img src={memberAvatar(activeChat, incoming.callerId, incoming.callerName)} alt="" className="w-full h-full object-cover rounded-full" />
              </div>
            </div>
            <p className="text-[10px] uppercase tracking-[0.3em] text-blue-400 font-black mb-2">Incoming {incoming.mode} call</p>
            <h3 className="text-2xl font-black tracking-tight">{incoming.callerName || 'Infino User'}</h3>
            <p className="text-xs text-white/50 mt-2 font-medium">Invitation from Nexus Network</p>
            
            <div className="mt-10 flex items-center justify-center gap-4">
              <button 
                onClick={() => window.dispatchEvent(new CustomEvent('infino:decline-call'))} 
                className="w-14 h-14 rounded-full bg-red-500/10 border border-red-500/20 hover:bg-red-500 hover:text-white text-red-500 flex items-center justify-center transition-all active:scale-90"
                title="Decline"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
              <button 
                onClick={() => window.dispatchEvent(new CustomEvent('infino:accept-call'))} 
                className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center transition-all active:scale-90 shadow-lg shadow-emerald-500/40"
                title="Accept"
              >
                {incoming.mode === 'video' ? <Video className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
              </button>
            </div>
          </div>
        </div>
      )}

      <div 
        ref={containerRef} 
        onMouseDown={onMouseDown}
        style={{ 
          left: isMaximized ? '50%' : `${pos.x}px`, 
          top: isMaximized ? '50%' : `${pos.y}px`,
          transform: isMaximized ? 'translate(-50%, -50%)' : (isDragging ? 'scale(1.02)' : 'scale(1)'),
          cursor: isDragging ? 'grabbing' : 'grab'
        }}
        className={cn(
          "fixed z-[110] transition-transform duration-200",
          !isDragging && "transition-all duration-300"
        )}
      >
        <div className={cn(
          "rounded-[28px] border border-white/20 bg-slate-900/80 backdrop-blur-3xl shadow-[0_32px_64px_rgba(0,0,0,0.5)] text-white overflow-hidden ring-1 ring-white/10 transition-all duration-500 ease-in-out",
          (mode === 'audio' && !screenSharerId) 
            ? "w-[400px] h-auto flex flex-col" 
            : (isMaximized ? "w-[min(94vw,1200px)] h-[min(90vh,800px)] flex flex-col" : "w-max")
        )}>
          <div className="px-5 py-4 flex items-center gap-4 min-w-[320px] border-b border-white/5 bg-white/[0.02]">
            <button
              onClick={() => setMinimized(!minimized)}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors text-white/50 hover:text-white shrink-0"
              title={minimized ? 'Expand' : 'Collapse'}
            >
              {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setSwapped(!swapped)}
              className={cn(
                "p-2 rounded-lg transition-all shrink-0",
                swapped ? "bg-blue-500 text-white shadow-lg" : "hover:bg-white/10 text-white/50 hover:text-white"
              )}
              title="Swap Big/Small View"
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full rotate-45">
                  <path d="m16 3 4 4-4 4" /><path d="M20 7H9" /><path d="m8 21-4-4 4-4" /><path d="M4 17h11" />
                </svg>
              </div>
            </button>
            
            <div className="flex-1 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.2em] font-black text-white/70">
                {stage === 'outgoing' ? 'Calling...' : stage === 'active' ? 'In call' : 'Call'}
              </p>
              <p className="text-sm font-black truncate">{title}</p>
              <p className="text-[11px] text-white/70">
                {mode === 'video' ? 'Video' : 'Voice'} · {Math.max(participants.length, remoteCount + 1)} participant(s)
              </p>
              {topSpeakerId && (
                <p className="text-[10px] text-emerald-300 font-bold uppercase tracking-wide mt-1">Active speaker detected</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!minimized && (
                <>
                  <button
                    onClick={() => window.dispatchEvent(new CustomEvent('infino:toggle-mute'))}
                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all"
                    title={isMuted ? 'Unmute' : 'Mute'}
                  >
                    {isMuted ? <MicOff className="w-5 h-5 text-white" /> : <Mic className="w-5 h-5 text-white" />}
                  </button>
                  {mode === 'video' && (
                    <>
                      <button
                        onClick={() => window.dispatchEvent(new CustomEvent('infino:toggle-camera'))}
                        className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all"
                        title={isCameraOff ? 'Camera on' : 'Camera off'}
                      >
                        {isCameraOff ? <VideoOff className="w-5 h-5 text-white" /> : <Video className="w-5 h-5 text-white" />}
                      </button>
                    </>
                  )}
                  {stage === 'active' && (
                    <button
                      onClick={() => window.dispatchEvent(new CustomEvent('infino:toggle-screen-share'))}
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center transition-all",
                        isScreenSharing ? "bg-blue-500 text-white shadow-lg shadow-blue-500/40" : "bg-white/10 hover:bg-white/20 text-white"
                      )}
                      title={isScreenSharing ? 'Stop sharing' : 'Share Screen'}
                      disabled={!!screenSharerId && !isScreenSharing}
                    >
                      {isScreenSharing ? <MonitorOff className="w-5 h-5" /> : (
                        <div className="w-6 h-6 flex flex-col items-center justify-center border-2 border-current rounded-md p-0.5">
                          <div className="w-0 h-0 border-l-[5px] border-r-[5px] border-b-[6px] border-l-transparent border-r-transparent border-b-current" />
                          <div className="w-[3px] h-[5px] bg-current" />
                        </div>
                      )}
                    </button>
                  )}
                  {/* Global Maximize button for scaling UI */}
                  {(mode === 'video' || !!screenSharerId) && (
                    <button
                      onClick={() => setIsMaximized((prev) => !prev)}
                      className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all"
                      title={isMaximized ? 'Minimize' : 'Maximize'}
                    >
                      {isMaximized ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                    </button>
                  )}
                </>
              )}
              <button
                onClick={() => window.dispatchEvent(new CustomEvent('infino:end-call'))}
                className="w-10 h-10 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-lg active:scale-95 transition-all"
                title="End call"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </div>
          </div>

          {!minimized && (stage === 'active' || stage === 'outgoing') && (
            <div className={cn("px-4 pb-4 flex-1 flex flex-col min-h-0", isMaximized && "px-8 pb-8")}>
              {mode === 'audio' && !screenSharerId ? (
                /* ─── VOICE CALL SPECIALIZED UI (COMPACT) ─── */
                <div className="flex-1 rounded-2xl bg-slate-900/40 border border-white/5 flex flex-col items-center justify-center p-8 relative overflow-hidden min-h-[300px]">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-500/5 via-transparent to-transparent" />
                  
                  <div className="relative mb-8">
                    {/* Pulsing rings for voice activity */}
                    <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping [animation-duration:3s]" />
                    <div className="absolute inset-0 rounded-full bg-blue-500/10 animate-ping [animation-duration:2s] [animation-delay:0.5s]" />
                    
                    <div className="relative w-32 h-32 rounded-full p-1 bg-gradient-to-br from-blue-500 to-indigo-600 shadow-[0_0_50px_rgba(37,99,235,0.3)]">
                       <img 
                        src={memberAvatar(activeChat, primaryRemoteId || '', title)} 
                        alt="" 
                        className="w-full h-full rounded-full object-cover border-4 border-slate-900" 
                      />
                    </div>
                  </div>

                  <div className="text-center z-10">
                    <h3 className="text-2xl font-black text-white tracking-tight leading-none mb-2">{title}</h3>
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <p className="text-[9px] font-black text-emerald-500 uppercase tracking-[0.2em]">
                        {stage === 'outgoing' ? 'Awaiting Audio Link' : 'Secure Voice Channel Active'}
                      </p>
                    </div>
                  </div>

                  {/* Audio visualizer bar mock */}
                  <div className="absolute bottom-10 left-10 right-10 flex items-end justify-center gap-1 h-12">
                     {[...Array(12)].map((_, i) => (
                       <div 
                        key={i} 
                        className="w-1.5 bg-blue-500/40 rounded-full animate-pulse" 
                        style={{ 
                          height: `${20 + Math.random() * 80}%`,
                          animationDelay: `${i * 0.1}s`,
                          animationDuration: '1.5s'
                        }} 
                       />
                     ))}
                  </div>
                </div>
              ) : (
                /* ─── VIDEO CALL UI ─── */
                <div className={cn(
                  "relative flex-1 rounded-3xl bg-black/80 overflow-hidden border border-white/10 shadow-2xl flex flex-col",
                  !isMaximized && "aspect-video"
                )}>
                  {/* ─── MAIN VIEW (Screen Share or Participant) ─── */}
                  {screenSharerId || sortedRemoteStreams.length > 0 ? (
                    (() => {
                      const sharerUserId = screenSharerId;
                      const [mainRemoteUserId, mainRemoteStream] = sortedRemoteStreams[0] || [null, null];
                      
                      // If someone is sharing screen, that's the main view
                      const activeStream = sharerUserId === String(user?._id || 'local') 
                        ? (useCallStore.getState().screenShareStream)
                        : (sharerUserId ? remoteStreams[sharerUserId] : (swapped ? localStream : mainRemoteStream));

                      const isSelfSharing = sharerUserId === String(user?._id || 'local');
                      const showAvatar = !activeStream && !isSelfSharing;

                      if (showAvatar) {
                        const avatarUid = swapped ? String(user?._id || 'local') : (sharerUserId || mainRemoteUserId);
                        return (
                          <div className="w-full h-full flex items-center justify-center bg-slate-900">
                            <div className="flex flex-col items-center gap-4">
                              <div className="relative">
                                <div className="absolute inset-0 bg-blue-500/20 blur-2xl rounded-full animate-pulse" />
                                <img src={memberAvatar(activeChat, String(avatarUid || 'local'), title)} alt="" className="w-28 h-28 rounded-full border-2 border-white/10 shadow-2xl" />
                              </div>
                              <p className="text-white/90 text-sm font-black tracking-tight uppercase">{avatarUid === String(user?._id || 'local') ? 'You' : memberDisplayName(activeChat, String(avatarUid))}</p>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div className="w-full h-full relative group/main">
                          <video
                            key={sharerUserId ? `share-${sharerUserId}` : (swapped ? 'swapped-on' : 'swapped-off')}
                            autoPlay
                            playsInline
                            muted={isSelfSharing || swapped}
                            ref={(el) => {
                              if (el && activeStream) {
                                el.srcObject = activeStream;
                              }
                            }}
                            className={cn("w-full h-full", sharerUserId ? "object-contain bg-slate-950" : "object-cover")}
                          />
                          {sharerUserId && (
                            <div className="absolute top-4 left-4 bg-blue-600/60 backdrop-blur-md px-3 py-1 rounded-full border border-white/20 flex items-center gap-2">
                              <MonitorUp className="w-3 h-3 text-white" />
                              <span className="text-[10px] font-black uppercase text-white tracking-widest">
                                {isSelfSharing ? 'Your Screen' : `${memberDisplayName(activeChat, sharerUserId)}'s Screen`}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    (() => {
                      // If user wants to see themselves big during outgoing
                      if (swapped && localStream && !isCameraOff) {
                        return (
                          <div className="w-full h-full relative group/main">
                             <video
                              autoPlay
                              playsInline
                              muted
                              ref={(el) => {
                                if (el && localStream) el.srcObject = localStream;
                              }}
                              className="w-full h-full object-cover mirror-mode"
                            />
                            <div className="absolute top-4 left-4 bg-black/40 backdrop-blur-md px-3 py-1 rounded-full border border-white/20 flex items-center gap-2">
                              <span className="text-[10px] font-black uppercase text-white tracking-widest">Your Private Preview</span>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div className="flex-1 w-full flex items-center justify-center bg-slate-950/80 min-h-[400px]">
                          <div className="flex flex-col items-center gap-8">
                            <div className="relative group">
                              <div className="absolute inset-0 bg-blue-500 blur-[80px] opacity-20 group-hover:opacity-40 transition-opacity animate-pulse" />
                              <div className="relative ring-4 ring-white/5 rounded-full p-2 bg-slate-900 shadow-2xl">
                                <img
                                  src={memberAvatar(activeChat, primaryRemoteId || '', title)}
                                  alt=""
                                  className="w-32 h-32 md:w-48 md:h-48 rounded-full border-2 border-white/10 object-cover"
                                />
                              </div>
                              {/* Pulsing signal rings */}
                              <div className="absolute inset-0 rounded-full border border-blue-500/30 animate-ping [animation-duration:3s]" />
                              <div className="absolute inset-0 rounded-full border border-blue-500/20 animate-ping [animation-duration:4s]" />
                            </div>
                            <div className="text-center z-10 px-6">
                              <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight leading-none mb-3">
                                {stage === 'outgoing' ? `Calling ` : ''}{title}
                              </h2>
                              <div className="flex items-center justify-center gap-3">
                                <div className="flex gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.3s]" />
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.15s]" />
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" />
                                </div>
                                <p className="text-[10px] md:text-xs font-black uppercase tracking-[0.4em] text-white/40">
                                  {stage === 'outgoing' ? 'Encrypted Nexus Link' : 'Secure P2P Channel'}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  )}

                  <div
                    className="absolute w-40 aspect-video rounded-xl bg-black/80 border-2 border-white/20 shadow-2xl overflow-hidden z-20 group/pip cursor-grab active:cursor-grabbing hover:ring-2 hover:ring-blue-500/50 transition-all"
                    style={{ right: 'auto', top: 'auto', left: `${pipPos.x}px`, bottom: `${pipPos.y}px` }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setPipDragging(true);
                      pipDragRef.current = { startX: e.clientX - pipPos.x, startY: e.clientY - pipPos.y };
                    }}
                    title="Drag picture-in-picture"
                  >
                    <div className="absolute inset-0 bg-gradient-to-b from-black/20 to-transparent pointer-events-none z-10" />
                    {(() => {
                      const [mainRemoteUserId, mainRemoteStream] = sortedRemoteStreams[0] || [null, null];
                      const mainCameraOn = mainRemoteUserId ? cameraStateByUser[mainRemoteUserId] !== false : false;
                      const pipStream = swapped ? mainRemoteStream : localStream;
                      const pipCameraOn = swapped ? mainCameraOn : !isCameraOff;
                      const pipUserId = swapped ? mainRemoteUserId : String(user?._id || 'local');

                      if (!pipCameraOn || !pipStream) {
                        return (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800">
                            <img src={memberAvatar(activeChat, String(pipUserId || 'local'), pipUserId === 'local' ? 'You' : undefined)} alt="" className="w-12 h-12 rounded-full mb-1 border border-white/20 shadow-lg" />
                            <div className="mt-1 flex gap-1">
                              <span className="w-1 h-1 rounded-full bg-white/40 animate-bounce [animation-delay:-0.3s]" />
                              <span className="w-1 h-1 rounded-full bg-white/40 animate-bounce [animation-delay:-0.15s]" />
                              <span className="w-1 h-1 rounded-full bg-white/40 animate-bounce" />
                            </div>
                          </div>
                        );
                      }

                      return (
                        <video
                          key={swapped ? 'pip-swapped-on' : 'pip-swapped-off'}
                          autoPlay
                          muted={!swapped}
                          playsInline
                          ref={(el) => {
                            if (el && pipStream) {
                              el.srcObject = pipStream;
                            }
                          }}
                          onLoadedMetadata={(e) => {
                            (e.target as HTMLVideoElement).play().catch(() => {});
                          }}
                          className="w-full h-full object-cover"
                        />
                      );
                    })()}
                    
                    <div className="absolute inset-0 bg-black/0 transition-colors z-30" onClick={() => setSwapped(!swapped)}>
                      {/* Interaction layer for swapping on click instead of hover button */}
                    </div>

                    <div className="absolute bottom-1.5 left-2 z-20 flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/10">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-[9px] font-black uppercase tracking-tighter text-white/90">{swapped ? (primaryRemoteId ? memberDisplayName(activeChat, primaryRemoteId) : 'User') : 'You'}</span>
                    </div>
                  </div>

                  {/* Speaker Indicator */}
                  {sortedRemoteStreams.length > 0 && topSpeakerId === sortedRemoteStreams[0][0] && (
                    <div className="absolute inset-0 border-2 border-emerald-400 pointer-events-none rounded-2xl" />
                  )}
                </div>
              )}

              {/* ─── OTHER PARTICIPANTS (Group Call) ─── */}
              {sortedRemoteStreams.length > 1 && (
                <div className="mt-2 flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
                  {sortedRemoteStreams.slice(1).map(([uid, stream]) => (
                    <div key={uid} className="relative w-24 h-16 shrink-0 rounded-lg bg-black/40 border border-white/10 overflow-hidden">
                      {cameraStateByUser[uid] === false ? (
                        <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                          <img src={memberAvatar(activeChat, uid)} alt="" className="w-8 h-8 rounded-full border border-white/20" />
                        </div>
                      ) : (
                        <video
                          autoPlay
                          playsInline
                          ref={(el) => {
                            if (el && stream && el.srcObject !== stream) el.srcObject = stream;
                          }}
                          className="w-full h-full object-cover"
                        />
                      )}
                      {topSpeakerId === uid && (
                        <div className="absolute inset-0 border-2 border-emerald-400 pointer-events-none rounded-lg" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

    </>
  );
};

