import { Mic, MicOff, PhoneOff, Video, VideoOff, Minimize2, Maximize2 } from 'lucide-react';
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

const memberAvatar = (chat: any, userId: string) => {
  const member = resolveMember(chat, userId);
  if (member?.avatarUrl) return member.avatarUrl;
  const seed = member?.firstName || userId || 'U';
  return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(seed)}`;
};

export const FloatingCallBar = () => {
  const mainVideoRef = useRef<HTMLVideoElement>(null);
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
    setMinimized
  } = useCallStore();

  const [pos, setPos] = useState({ x: 90, y: 20 }); // bottom-4 left-24 approx
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number } | null>(null);
  const [pipPos, setPipPos] = useState({ x: 0, y: 0 });
  const [pipDragging, setPipDragging] = useState(false);
  const pipDragRef = useRef<{ startX: number; startY: number } | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);

  const onMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return; // Don't drag if clicking buttons
    setIsDragging(true);
    dragRef.current = { startX: e.clientX - pos.x, startY: e.clientY - pos.y };
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (isDragging && dragRef.current) {
        setPos({ x: e.clientX - dragRef.current.startX, y: e.clientY - dragRef.current.startY });
      }
      if (pipDragging && pipDragRef.current) {
        setPipPos({ x: e.clientX - pipDragRef.current.startX, y: e.clientY - pipDragRef.current.startY });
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
        <div className="fixed inset-0 z-[120] bg-black/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white/10 dark:bg-slate-900/35 backdrop-blur-2xl shadow-2xl p-6 text-white">
            <p className="text-xs uppercase tracking-[0.25em] text-white/70 font-black">Incoming {incoming.mode} call</p>
            <h3 className="mt-2 text-xl font-black">Infino Call Request</h3>
            <p className="text-sm text-white/90 mt-1 font-semibold">{incoming.callerName || incoming.callerId}</p>
            <p className="text-xs text-white/70 mt-1">wants to connect on {incoming.mode} call</p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button onClick={() => window.dispatchEvent(new CustomEvent('infino:decline-call'))} className="px-4 py-2 rounded-xl bg-slate-700/60 hover:bg-slate-600/60 text-sm font-bold">
                Ignore
              </button>
              <button onClick={() => window.dispatchEvent(new CustomEvent('infino:decline-call'))} className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-sm font-bold">
                Decline
              </button>
              <button onClick={() => window.dispatchEvent(new CustomEvent('infino:accept-call'))} className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-sm font-bold">
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      <div 
        ref={containerRef} 
        onMouseDown={onMouseDown}
        style={{ 
          right: isMaximized ? '20px' : 'auto',
          left: isMaximized ? 'auto' : `${pos.x}px`, 
          top: isMaximized ? '20px' : 'auto',
          bottom: isMaximized ? '20px' : '20px',
          transform: isDragging ? 'scale(1.02)' : 'scale(1)',
          cursor: isDragging ? 'grabbing' : 'grab'
        }}
        className={cn(
          "fixed z-[110] transition-transform duration-200",
          !isDragging && "transition-all duration-300"
        )}
      >
        <div className={cn(
          "rounded-2xl border border-white/20 bg-white/10 dark:bg-slate-900/40 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.35)] text-white",
          isMaximized ? "w-[min(88vw,980px)]" : ""
        )}>
          <div className="px-4 py-3 flex items-center gap-3 min-w-[320px]">
            <button
              onClick={() => setMinimized(!minimized)}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors"
              title={minimized ? 'Expand' : 'Collapse'}
            >
              {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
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
                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    title={isMuted ? 'Unmute' : 'Mute'}
                  >
                    {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                  {mode === 'video' && (
                    <>
                      <button
                        onClick={() => window.dispatchEvent(new CustomEvent('infino:toggle-camera'))}
                        className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                        title={isCameraOff ? 'Camera on' : 'Camera off'}
                      >
                        {isCameraOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => setIsMaximized((prev) => !prev)}
                        className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                        title={isMaximized ? 'Minimize call view' : 'Maximize call view'}
                      >
                        {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                      </button>
                    </>
                  )}
                </>
              )}
              <button
                onClick={() => window.dispatchEvent(new CustomEvent('infino:end-call'))}
                className="w-10 h-10 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center"
                title="End call"
              >
                <PhoneOff className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!minimized && stage === 'active' && (
            <div className="px-4 pb-4">
              <div className="relative aspect-video rounded-2xl bg-black/60 overflow-hidden border border-white/10 shadow-2xl">
                {/* ─── MAIN VIEW (First Remote Participant) ─── */}
                {sortedRemoteStreams.length > 0 ? (
                  (() => {
                    const [mainRemoteUserId, mainRemoteStream] = sortedRemoteStreams[0];
                    const mainCameraOn = cameraStateByUser[mainRemoteUserId] !== false;
                    if (!mainCameraOn) {
                      return (
                        <div className="w-full h-full flex items-center justify-center bg-slate-900">
                          <div className="flex flex-col items-center gap-3">
                            <img src={memberAvatar(activeChat, mainRemoteUserId)} alt="" className="w-24 h-24 rounded-full border border-white/20" />
                            <p className="text-white/90 text-sm font-bold">{memberDisplayName(activeChat, mainRemoteUserId)}</p>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <video
                        autoPlay
                        playsInline
                        ref={(el) => {
                          if (el && mainRemoteStream && el.srcObject !== mainRemoteStream) el.srcObject = mainRemoteStream;
                          (mainVideoRef as any).current = el;
                        }}
                        className="w-full h-full object-cover"
                      />
                    );
                  })()
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                      <img
                        src={memberAvatar(activeChat, primaryRemoteId || '')}
                        alt=""
                        className="w-20 h-20 rounded-full border border-white/20 object-cover"
                      />
                      <p className="text-[12px] font-bold text-white/90">
                        {primaryRemoteId ? memberDisplayName(activeChat, primaryRemoteId) : 'Waiting for participant...'}
                      </p>
                      <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Waiting for video...</p>
                    </div>
                  </div>
                )}

                {/* ─── PiP VIEW (Local User) ─── */}
                <div
                  className="absolute w-40 aspect-video rounded-xl bg-black/80 border-2 border-white/20 shadow-2xl overflow-hidden z-20 group/pip cursor-grab active:cursor-grabbing"
                  style={{ right: 'auto', top: 'auto', left: `${pipPos.x}px`, bottom: `${pipPos.y}px` }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setPipDragging(true);
                    pipDragRef.current = { startX: e.clientX - pipPos.x, startY: e.clientY - pipPos.y };
                  }}
                  title="Drag picture-in-picture"
                >
                  <div className="absolute inset-0 bg-gradient-to-b from-black/40 to-transparent pointer-events-none z-10" />
                  <video
                    autoPlay
                    muted
                    playsInline
                    ref={(el) => {
                      if (el && localStream && el.srcObject !== localStream) {
                        el.srcObject = localStream;
                      }
                    }}
                    onLoadedMetadata={(e) => {
                      (e.target as HTMLVideoElement).play().catch(() => {});
                    }}
                    className={`w-full h-full object-cover transition-opacity duration-300 ${isCameraOff ? 'opacity-0' : 'opacity-100'}`}
                  />
                  {isCameraOff && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800">
                      <img src={memberAvatar(activeChat, String(user?._id || 'local'))} alt="" className="w-10 h-10 rounded-full mb-1 border border-white/20 shadow-lg" />
                      <VideoOff className="w-4 h-4 text-white/40" />
                    </div>
                  )}
                  <div className="absolute bottom-1.5 left-2 z-20 flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/10">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[9px] font-black uppercase tracking-tighter text-white/90">You</span>
                  </div>
                  {topSpeakerId === String(user?._id || 'local') && (
                    <div className="absolute inset-0 border-2 border-emerald-400 pointer-events-none rounded-xl z-20" />
                  )}
                </div>

                {/* Speaker Indicator */}
                {sortedRemoteStreams.length > 0 && topSpeakerId === sortedRemoteStreams[0][0] && (
                  <div className="absolute inset-0 border-2 border-emerald-400 pointer-events-none rounded-2xl" />
                )}
              </div>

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

