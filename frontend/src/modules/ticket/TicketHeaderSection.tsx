import React from 'react';
import { 
  Hash, UserPlus, Search, Loader2, CheckSquare, 
  Share2, Flame, CheckCircle2, Edit2, Trash2 
} from 'lucide-react';
import { cn } from '../../utils/cn';

interface TicketHeaderSectionProps {
  ticket: any;
  prioTheme: any;
  showAssignPicker: boolean;
  setShowAssignPicker: (v: boolean) => void;
  memberSearch: string;
  setMemberSearch: (v: string) => void;
  loadingMembers: boolean;
  memberResults: any[];
  handleAssignUser: (id: string) => void;
  handleRemoveAssign: (id: string) => void;
  setShowShare: (v: boolean) => void;
  setShowReopenModal: (v: boolean) => void;
  handleCloseTicket: () => void;
  isEditing: boolean;
  setIsEditing: (v: boolean) => void;
  handleSaveEdit: () => void;
  handleDelete: () => void;
  saving: boolean;
  canModify?: boolean;
}

export const TicketHeaderSection: React.FC<TicketHeaderSectionProps> = ({
  ticket, prioTheme,
  showAssignPicker, setShowAssignPicker,
  memberSearch, setMemberSearch,
  loadingMembers, memberResults,
  handleAssignUser, handleRemoveAssign,
  setShowShare, setShowReopenModal,
  handleCloseTicket,
  isEditing, setIsEditing,
  handleSaveEdit, handleDelete,
  saving,
  canModify = true
}) => {
  return (
    <div className="flex items-center justify-between px-10 py-6 border-b border-main bg-input/10 shrink-0">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2 text-[10px] font-black uppercase text-muted tracking-widest bg-input border border-main px-3 py-1.5 rounded-xl shadow-sm">
          <Hash className="w-3.5 h-3.5" />
          {ticket._id.substring(ticket._id.length - 8).toUpperCase()}
        </div>
        
        <div className={cn("px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm", prioTheme.bg)}>
          {ticket.priority}
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2.5 justify-end">
            {(ticket.assignedUsers || []).filter(Boolean).slice(0, 3).map((u: any, i: number) => (
              <div 
                key={i} 
                className="w-7 h-7 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 border-2 border-card flex items-center justify-center text-[9px] font-black text-white uppercase shadow-md overflow-hidden transition-transform hover:scale-110"
                title={`${u.firstName} ${u.lastName}`}
              >
                 {u.avatarUrl ? (
                   <img src={u.avatarUrl} alt={u.firstName} className="w-full h-full object-cover" />
                 ) : (
                   u.firstName?.[0]
                 )}
              </div>
            ))}
            {(ticket.assignedUsers?.length || 0) > 3 && (
              <div className="w-7 h-7 rounded-xl bg-input border-2 border-card flex items-center justify-center text-[8px] font-black text-muted uppercase shadow-sm">
                 +{(ticket.assignedUsers?.length || 0) - 3}
              </div>
            )}
          </div>
          
          <div className="relative" data-picker-dropdown="assign">
            {canModify && (
              <button 
                data-assign-picker="trigger"
                onClick={() => setShowAssignPicker(!showAssignPicker)} 
                className="w-10 h-10 rounded-2xl border-2 border-dashed border-main bg-white/50 flex items-center justify-center text-blue-600 hover:text-white hover:border-blue-600 hover:bg-blue-600 transition-all active:scale-90 shadow-sm"
                title="Assign Member"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            )}
            {showAssignPicker && (
              <div data-assign-picker="dropdown" className="absolute top-full right-0 mt-3 w-72 bg-card border border-main rounded-2xl shadow-2xl z-[100] py-2 animate-in fade-in slide-in-from-top-2 overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-main bg-input/10">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted mb-2">Assign Team Members</p>
                  <div className="relative text-main">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
                    <input
                      className="w-full bg-input border border-main rounded-xl pl-9 pr-3 py-2 text-xs outline-none focus:border-blue-500 placeholder:text-muted/40 font-semibold"
                      placeholder="Search members..."
                      autoFocus
                      value={memberSearch}
                      onChange={e => setMemberSearch(e.target.value)}
                    />
                  </div>
                </div>
                <div className="max-h-[300px] overflow-y-auto custom-scrollbar py-1 text-main">
                  {loadingMembers ? (
                    <div className="px-4 py-6 flex items-center justify-center flex-col gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    </div>
                  ) : memberResults.filter(Boolean).map((m: any) => {
                    const isAssigned = (ticket.assignedUsers || []).filter(Boolean).some((u: any) => (u._id || u) === m._id);
                    return (
                      <button
                        key={m._id}
                        onClick={() => isAssigned ? handleRemoveAssign(m._id) : handleAssignUser(m._id)}
                        className={cn("w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-all", isAssigned && "bg-blue-50/30")}
                      >
                        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-black text-white shadow-md overflow-hidden transition-all", isAssigned ? "bg-gradient-to-br from-blue-600 to-indigo-700" : "bg-slate-300")}>
                           {m.avatarUrl ? (
                             <img src={m.avatarUrl} alt={m.firstName} className="w-full h-full object-cover" />
                           ) : (
                             (m.firstName || m.email)?.[0]?.toUpperCase()
                           )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[11px] font-black text-main block truncate uppercase">{m.firstName}</span>
                          <span className="text-[9px] font-bold text-muted/60 truncate block">{m.email}</span>
                        </div>
                        {isAssigned && <CheckSquare className="w-3.5 h-3.5 text-blue-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="w-px h-6 bg-border-main mx-1" />

        {canModify && (
          <button 
            onClick={() => setShowShare(true)} 
            className="w-10 h-10 flex items-center justify-center hover:bg-blue-600 hover:text-white rounded-2xl text-blue-600 transition-all border border-blue-600/10 bg-blue-600/5 shadow-sm active:scale-95"
            title="Share Ticket"
          >
            <Share2 className="w-4.5 h-4.5" />
          </button>
        )}
        {canModify && (
          <>
            <div className="w-px h-6 bg-border-main mx-1" />
            {ticket.status === 'DONE' ? (
              <button 
                type="button"
                onClick={() => setShowReopenModal(true)}
                className="h-10 px-5 rounded-2xl text-[10px] font-black uppercase tracking-wider bg-orange-600 text-white shadow-lg active:scale-95 transition-all flex items-center gap-2"
              >
                <Flame className="w-3.5 h-3.5" />
                Reopen Ticket
              </button>
            ) : (
              <button 
                type="button"
                onClick={handleCloseTicket}
                className="h-10 px-5 rounded-2xl text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white shadow-lg active:scale-95 transition-all flex items-center gap-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Close Ticket
              </button>
            )}
          </>
        )}

        {canModify && (
          <>
            <div className="w-px h-6 bg-border-main mx-1" />
            <button 
              type="button"
              disabled={saving}
              onClick={() => isEditing ? handleSaveEdit() : setIsEditing(true)} 
              className={cn("h-10 px-5 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2", isEditing ? "bg-blue-600 text-white shadow-lg active:scale-95" : "bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600")}
            >
              {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Edit2 className="w-3 h-3" />}
              {isEditing ? 'Save' : 'Edit'}
            </button>
            <div className="w-px h-6 bg-border-main mx-1" />
            <button type="button" onClick={handleDelete} className="w-10 h-10 flex items-center justify-center hover:bg-red-600 hover:text-white rounded-2xl text-muted/50 transition-all border border-main active:scale-95">
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
