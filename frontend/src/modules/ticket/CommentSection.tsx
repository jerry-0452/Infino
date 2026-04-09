import React, { useState, useRef, useMemo } from 'react';
import { MessageSquare, Loader2, Trash2, AtSign, Send, User, Hash, CheckSquare } from 'lucide-react';
import { format } from 'date-fns';

interface CommentSectionProps {
  ticket: any;
  user: any;
  members?: any[];
  newCommentText: string;
  setNewCommentText: (v: string) => void;
  isAddingComment: boolean;
  handleAddComment: (e: React.FormEvent, mentions?: string[]) => void;
  handleDeleteComment: (id: string) => void;
  canModify?: boolean;
}

export const CommentSection: React.FC<CommentSectionProps> = ({
  ticket, user, members = [],
  newCommentText, setNewCommentText,
  isAddingComment, handleAddComment,
  handleDeleteComment,
  canModify = true
}) => {
  const [showMentions, setShowMentions] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [selectedMentions, setSelectedMentions] = useState<string[]>([]);
  const [showChecklists, setShowChecklists] = useState(false);
  const [checklistSearch, setChecklistSearch] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const filteredMembers = useMemo(() => {
    return members.filter(m => 
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(mentionSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(mentionSearch.toLowerCase())
    );
  }, [members, mentionSearch]);

  const filteredChecklists = useMemo(() => {
    return (ticket?.checklist || []).filter((c: any) => 
      c.title.toLowerCase().includes(checklistSearch.toLowerCase())
    );
  }, [ticket, checklistSearch]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setNewCommentText(value);
    
    // Auto-resize
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';

    // Mention/Checklist detection
    const cursorPosition = e.target.selectionStart;
    const textBeforeCursor = value.substring(0, cursorPosition);
    const lastAtIdx = textBeforeCursor.lastIndexOf('@');
    const lastHashIdx = textBeforeCursor.lastIndexOf('#');

    let mentionActive = false;
    
    // Check @ mention
    if (lastAtIdx !== -1 && (lastAtIdx === 0 || textBeforeCursor[lastAtIdx - 1] === ' ' || textBeforeCursor[lastAtIdx - 1] === '\n')) {
      if (lastHashIdx === -1 || lastAtIdx > lastHashIdx) {
        const searchStr = textBeforeCursor.substring(lastAtIdx + 1);
        if (!searchStr.includes(' ')) {
          setMentionSearch(searchStr);
          setShowMentions(true);
          setShowChecklists(false);
          mentionActive = true;
        }
      }
    }
    
    // Check # checklist mention
    if (!mentionActive && lastHashIdx !== -1 && (lastHashIdx === 0 || textBeforeCursor[lastHashIdx - 1] === ' ' || textBeforeCursor[lastHashIdx - 1] === '\n')) {
      if (lastAtIdx === -1 || lastHashIdx > lastAtIdx) {
        const searchStr = textBeforeCursor.substring(lastHashIdx + 1);
        if (!searchStr.includes(' ')) {
          setChecklistSearch(searchStr);
          setShowChecklists(true);
          setShowMentions(false);
          mentionActive = true;
        }
      }
    }

    if (!mentionActive) {
      setShowMentions(false);
      setShowChecklists(false);
    }
  };

  const selectMember = (member: any) => {
    const cursorPosition = textareaRef.current?.selectionStart || 0;
    const value = newCommentText;
    const textBeforeAt = value.substring(0, value.lastIndexOf('@', cursorPosition));
    const textAfterMention = value.substring(cursorPosition);
    
    const mentionText = `@${member.firstName} ${member.lastName} `;
    const newText = textBeforeAt + mentionText + textAfterMention;
    
    setNewCommentText(newText);
    setSelectedMentions(prev => [...new Set([...prev, String(member._id)])]);
    setShowMentions(false);
    
    // Focus back and set cursor
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const newPos = textBeforeAt.length + mentionText.length;
        textareaRef.current.setSelectionRange(newPos, newPos);
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
      }
    }, 0);
  };

  const selectChecklist = (item: any) => {
    const cursorPosition = textareaRef.current?.selectionStart || 0;
    const value = newCommentText;
    const textBeforeHash = value.substring(0, value.lastIndexOf('#', cursorPosition));
    const textAfterMention = value.substring(cursorPosition);
    
    const mentionText = `[Task: ${item.title}] `;
    const newText = textBeforeHash + mentionText + textAfterMention;
    
    setNewCommentText(newText);
    setShowChecklists(false);
    
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const newPos = textBeforeHash.length + mentionText.length;
        textareaRef.current.setSelectionRange(newPos, newPos);
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
      }
    }, 0);
  };

  const onAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    handleAddComment(e, selectedMentions);
    setSelectedMentions([]);
  };

  return (
    <div className="pt-10 border-t border-white/5 space-y-10">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-2xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center">
            <MessageSquare className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h4 className="text-[12px] font-black uppercase tracking-[0.2em] text-white">Comments</h4>
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">Telemetry Synchronization Active</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 py-1.5 bg-white/5 rounded-full border border-white/10">
           <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
           <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">Live Signal</span>
        </div>
      </div>

      {canModify && (
        <form onSubmit={onAddComment} className="relative group">
          {showMentions && filteredMembers.length > 0 && (
            <div 
              className="absolute left-0 top-full mt-2 w-72 bg-[#0f172a] border border-white/10 rounded-3xl shadow-[0_40px_100px_-20px_rgba(0,0,0,0.8)] z-50 overflow-hidden backdrop-blur-3xl animate-in fade-in slide-in-from-top-2 duration-300"
            >
              <div className="p-4 bg-white/5 border-b border-white/5 flex items-center justify-between">
                <span className="text-[9px] font-black text-blue-400 uppercase tracking-[0.2em] flex items-center gap-2">
                  <AtSign className="w-3 h-3" /> Mention Member
                </span>
                <span className="text-[8px] font-bold text-slate-500 uppercase">{filteredMembers.length} Found</span>
              </div>
              <div className="max-h-60 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                  {filteredMembers.map(m => (
                    <button
                      key={m._id}
                      type="button"
                      onClick={() => selectMember(m)}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-blue-600 group/item transition-all text-left"
                    >
                      <div className="w-8 h-8 rounded-xl bg-slate-800 border border-white/5 flex items-center justify-center group-hover/item:border-white/20">
                        <User className="w-4 h-4 text-slate-500 group-hover/item:text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-black text-white group-hover/item:text-white truncate uppercase">{m.firstName} {m.lastName}</p>
                        <p className="text-[9px] font-medium text-slate-500 group-hover/item:text-blue-100 truncate">{m.email}</p>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {showChecklists && filteredChecklists.length > 0 && (
            <div 
              className="absolute left-0 top-full mt-2 w-72 bg-[#0f172a] border border-white/10 rounded-3xl shadow-[0_40px_100px_-20px_rgba(0,0,0,0.8)] z-50 overflow-hidden backdrop-blur-3xl animate-in fade-in slide-in-from-top-2 duration-300"
            >
              <div className="p-4 bg-white/5 border-b border-white/5 flex items-center justify-between">
                <span className="text-[9px] font-black text-amber-500 uppercase tracking-[0.2em] flex items-center gap-2">
                  <Hash className="w-3 h-3" /> Link Checklist
                </span>
                <span className="text-[8px] font-bold text-slate-500 uppercase">{filteredChecklists.length} Found</span>
              </div>
              <div className="max-h-60 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                  {filteredChecklists.map((c: any) => (
                    <button
                      key={c._id}
                      type="button"
                      onClick={() => selectChecklist(c)}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-amber-600/20 group/item transition-all text-left border border-transparent hover:border-amber-500/30"
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${c.isDone ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400' : 'bg-slate-800 border-white/5 text-slate-500'}`}>
                        <CheckSquare className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-medium text-white truncate">{c.title}</p>
                        <p className="text-[9px] font-black text-slate-500 uppercase mt-0.5">{c.isDone ? 'COMPLETED' : 'PENDING'}</p>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="relative">
              <textarea
                ref={textareaRef}
                className="w-full bg-white/[0.03] border-2 border-white/5 rounded-[40px] px-8 py-6 text-[15px] text-white placeholder:text-slate-600 outline-none focus:border-blue-600/40 focus:bg-white/[0.05] transition-all min-h-[80px] max-h-[400px] resize-none pr-20 shadow-inner italic font-medium"
                placeholder="Write a comment... (Use @ to mention members, # to tag a checklist)"
                value={newCommentText}
                onChange={handleTextChange}
                onFocus={() => {
                  if (newCommentText.includes('@') || newCommentText.includes('#')) {
                      // re-check if mention/checklist was active
                      handleTextChange({ target: textareaRef.current } as any);
                  }
                }}
              />
              <div className="absolute right-4 bottom-4 flex items-center gap-2">
                  <button 
                    type="submit" 
                    disabled={isAddingComment || !newCommentText.trim()} 
                    className="w-14 h-14 bg-blue-600 text-white rounded-[24px] hover:bg-blue-700 transition-all shadow-[0_20px_50px_-10px_rgba(37,99,235,0.4)] active:scale-90 disabled:opacity-30 disabled:grayscale grid place-items-center group"
                  >
                    {isAddingComment ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />}
                  </button>
              </div>
          </div>
        </form>
      )}

      <div className="space-y-8 pb-32">
        {(ticket?.comments || []).slice().reverse().map((c: any, i: number) => (
          <div key={i} className="flex gap-6 group">
            <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-[20px] bg-gradient-to-br from-slate-800 to-slate-900 border border-white/10 flex items-center justify-center text-sm font-black text-blue-400 shadow-xl relative overflow-hidden ring-4 ring-black/40">
                  <div className="absolute inset-0 bg-blue-500/5" />
                  {c.user?.firstName?.[0] || 'A'}
                </div>
                {i !== (ticket.comments.length - 1) && <div className="w-px h-full bg-gradient-to-b from-white/10 to-transparent mt-4 opacity-30" />}
            </div>
            
            <div className="flex-1 space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <p className="text-[13px] font-black text-white uppercase tracking-tight leading-none">{c.user?.firstName} {c.user?.lastName}</p>
                  <div className="w-1 h-1 rounded-full bg-slate-700" />
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{format(new Date(c.createdAt), 'MMM d, HH:mm')}</p>
                </div>
                {canModify && (user?._id === (c.createdBy?._id || c.createdBy)) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteComment(c._id)}
                    className="p-2 text-slate-600 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                    title="Delete Comment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              
              <div className="relative">
                 <div className="absolute -left-4 top-0 bottom-0 w-1 bg-blue-600/20 rounded-full opacity-0 group-hover:opacity-100 transition-all" />
                 <p className="text-[15px] font-medium text-slate-300 leading-relaxed whitespace-pre-wrap break-words italic">
                    {c.text}
                 </p>
              </div>
            </div>
          </div>
        ))}
        {(!ticket?.comments || ticket.comments.length === 0) && (
            <div className="py-20 flex flex-col items-center gap-6 opacity-30">
               <div className="w-20 h-20 rounded-[32px] bg-white/5 border border-white/10 flex items-center justify-center">
                  <MessageSquare className="w-10 h-10 text-slate-500" />
               </div>
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.5em]">No Data Transmitted</p>
            </div>
        )}
      </div>
    </div>
  );
};
