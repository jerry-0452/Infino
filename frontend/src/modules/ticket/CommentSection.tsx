import React from 'react';
import { MessageSquare, Plus, Loader2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

interface CommentSectionProps {
  ticket: any;
  user: any;
  newCommentText: string;
  setNewCommentText: (v: string) => void;
  isAddingComment: boolean;
  handleAddComment: (e: React.FormEvent) => void;
  handleDeleteComment: (id: string) => void;
}

export const CommentSection: React.FC<CommentSectionProps> = ({
  ticket, user,
  newCommentText, setNewCommentText,
  isAddingComment, handleAddComment,
  handleDeleteComment
}) => {
  return (
    <div className="pt-6 border-t border-main space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-input border border-main flex items-center justify-center">
          <MessageSquare className="w-4 h-4 text-slate-500" />
        </div>
        <h4 className="text-[10px] font-black uppercase tracking-widest text-muted/50">Mission Log</h4>
      </div>

      <form onSubmit={handleAddComment} className="relative">
        <textarea
          className="w-full bg-input/40 border-2 border-main rounded-3xl px-6 py-4 text-sm text-main placeholder:text-muted/40 outline-none focus:border-blue-500/50 transition-all min-h-[50px] resize-none"
          placeholder="Transmit new update..."
          value={newCommentText}
          onChange={e => {
            setNewCommentText(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = e.target.scrollHeight + 'px';
          }}
        />
        <button type="submit" disabled={isAddingComment} className="absolute right-3 bottom-3 w-10 h-10 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20 active:scale-95 disabled:opacity-50 grid place-items-center">
          {isAddingComment ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
        </button>
      </form>

      <div className="space-y-4 pb-20">
        {(ticket?.comments || []).slice().reverse().map((c: any, i: number) => (
          <div key={i} className="bg-input/10 border border-main p-5 rounded-[2rem] space-y-3 relative group overflow-hidden transition-all hover:bg-input/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-xs font-black text-white shadow-lg">
                  {c.user?.firstName?.[0] || 'A'}
                </div>
                <div>
                  <p className="text-xs font-black text-main uppercase tracking-tight">{c.user?.firstName} {c.user?.lastName}</p>
                  <p className="text-[9px] font-black text-muted uppercase tracking-widest">{format(new Date(c.createdAt), 'MMM d, HH:mm')}</p>
                </div>
              </div>
              {(user?._id === (c.createdBy?._id || c.createdBy)) && (
                <button
                  type="button"
                  onClick={() => handleDeleteComment(c._id)}
                  className="p-2 text-muted/30 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all group-hover:text-red-500/60"
                  title="Delete Comment"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-sm font-medium text-main leading-relaxed pl-12">{c.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
