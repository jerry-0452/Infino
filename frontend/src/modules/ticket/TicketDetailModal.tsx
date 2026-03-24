import { useState, useEffect, useRef } from 'react';
import { 
  CheckCircle2, Plus, Trash2, Activity, Edit2,
  Calendar as CalendarIcon, Loader2, ChevronDown,
  MessageSquare, Server, Layout, Database,
  Terminal, Shield, Brain, ArrowLeft, AlertTriangle, CheckSquare, Search
} from 'lucide-react';
import { useTicketStore } from '../../store/ticketStore';
import { useProjectStore } from '../../store/projectStore';
import { 
  updateTicket as apiUpdateTicket, 
  deleteTicket as apiDeleteTicket,
  addChecklistItem,
  updateChecklistItem,
  toggleChecklistItem,
  deleteChecklistItem
} from '../../services/ticket.service';
import { getMembers } from '../../services/organization.service';
import { format, isPast, isToday, differenceInDays } from 'date-fns';
import type { Ticket } from '../../types';

interface Props {
  ticketId: string | null;
  onClose: () => void;
}

const PRIORITY_CONFIG: Record<string, { label: string; dot: string; bg: string; text: string }> = {
  CRITICAL: { label: 'Critical', dot: 'bg-red-500', bg: 'bg-red-50 dark:bg-red-950/20', text: 'text-red-700 dark:text-red-400' },
  HIGH: { label: 'High', dot: 'bg-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/20', text: 'text-amber-700 dark:text-amber-400' },
  MEDIUM: { label: 'Medium', dot: 'bg-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/20', text: 'text-blue-700 dark:text-blue-400' },
  LOW: { label: 'Low', dot: 'bg-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/20', text: 'text-emerald-700 dark:text-emerald-400' },
};

const SCOPE_OPTIONS = [
  { value: 'FRONTEND', label: 'Frontend', icon: Layout },
  { value: 'BACKEND', label: 'Backend', icon: Server },
  { value: 'DATABASE', label: 'Database', icon: Database },
  { value: 'DEVOPS', label: 'DevOps', icon: Terminal },
  { value: 'UI/UX', label: 'UI/UX', icon: Brain },
  { value: 'QA', label: 'QA', icon: Shield },
  { value: 'OTHER', label: 'General', icon: Plus },
];

const appendChecklistSubpoint = (value: string) => {
  const lines = value.split('\n');
  const existingSubpoints = lines.slice(1).filter((line) => line.trim().length > 0).length;
  const nextLabel = String.fromCharCode(97 + existingSubpoints);
  return `${value}\n   ${nextLabel}. `;
};

export const TicketDetailModal = ({ ticketId, onClose }: Props) => {
  const { tickets, updateTicketLocal, deleteTicketAction } = useTicketStore();
  const { columns } = useProjectStore();
  
  const [activeTab, setActiveTab] = useState<'checklist' | 'activity' | 'comments'>('checklist');
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [savingChecklist, setSavingChecklist] = useState<string | null>(null);
  const [editingChecklistItem, setEditingChecklistItem] = useState<string | null>(null);
  const [editChecklistValue, setEditChecklistValue] = useState('');
  const [showPriorityPicker, setShowPriorityPicker] = useState(false);
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const [showScopePicker, setShowScopePicker] = useState(false);
  const [showAssignPicker, setShowAssignPicker] = useState(false);
  const [editingDate, setEditingDate] = useState<'due' | 'expected' | null>(null);
  const [saving, setSaving] = useState(false);
  const [orgMembers, setOrgMembers] = useState<any[]>([]);
  const modalRef = useRef<HTMLDivElement>(null);

  // Click outside handler — close modal
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  // Close all picker dropdowns on any click inside the modal (but outside the dropdown itself)
  useEffect(() => {
    function handleModalClick(event: MouseEvent) {
      const target = event.target as HTMLElement;
      // If the click target is not inside a dropdown (z-50 absolute positioned), close all pickers
      if (!target.closest('[data-picker-dropdown]')) {
        closeAllPickers();
      }
    }
    const el = modalRef.current;
    if (el) el.addEventListener('mousedown', handleModalClick);
    return () => { if (el) el.removeEventListener('mousedown', handleModalClick); };
  });

  useEffect(() => {
    getMembers().then((res: any) => {
      if (res.success) setOrgMembers(res.data);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (ticketId) {
      const found = tickets.find(t => t._id === ticketId);
      if (found) {
        setTicket({ ...found });
        setEditTitle(found.title);
        setEditDesc(found.description || '');
      }
    } else {
      setTicket(null);
      setIsEditing(false);
    }
  }, [ticketId, tickets]);

  const closeAllPickers = () => {
    setShowPriorityPicker(false);
    setShowStatusPicker(false);
    setShowScopePicker(false);
    setShowAssignPicker(false);
    setEditingDate(null);
  };

  const handleToggleChecklist = async (itemId: string, currentDone: boolean) => {
    if (!ticket) return;
    
    // Optimistic Update
    const newDone = !currentDone;
    const updatedChecklist = (ticket.checklist || []).map(item => 
      item._id === itemId ? { ...item, isDone: newDone } : item
    );
    updateTicketLocal(ticket._id, { checklist: updatedChecklist });
    setTicket(prev => prev ? { ...prev, checklist: updatedChecklist } : null);

    setSavingChecklist(itemId);
    try {
      const res = await toggleChecklistItem(ticket._id, itemId);
      if (res.success) {
        // Sync with backend response (e.g. ID, order etc if needed)
        updateTicketLocal(ticket._id, { checklist: res.data });
      } else {
        // Revert on failure
        const revertedChecklist = (ticket.checklist || []).map(item => 
          item._id === itemId ? { ...item, isDone: currentDone } : item
        );
        updateTicketLocal(ticket._id, { checklist: revertedChecklist });
        setTicket(prev => prev ? { ...prev, checklist: revertedChecklist } : null);
      }
    } catch {
      // Revert on failure
      const revertedChecklist = (ticket.checklist || []).map(item => 
        item._id === itemId ? { ...item, isDone: currentDone } : item
      );
      updateTicketLocal(ticket._id, { checklist: revertedChecklist });
    } finally { setSavingChecklist(null); }
  };

  const handleRenameChecklistItem = async (itemId: string) => {
    if (!ticket || !editChecklistValue.trim()) { setEditingChecklistItem(null); return; }
    setSavingChecklist(itemId);
    try {
      const res = await updateChecklistItem(ticket._id, itemId, { title: editChecklistValue.trim() });
      if (res.success) updateTicketLocal(ticket._id, { checklist: res.data });
      setEditingChecklistItem(null);
    } finally { setSavingChecklist(null); }
  };

  const handleAddChecklistItem = async (e?: any, keepOpen = false) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (!ticket || !newChecklistItem.trim()) return;
    try {
      const res = await addChecklistItem(ticket._id, newChecklistItem.trim());
      if (res.success) {
        updateTicketLocal(ticket._id, { checklist: res.data });
        setTicket(prev => prev ? { ...prev, checklist: res.data } : null);
        setNewChecklistItem('');
        if (!keepOpen) setIsAddingItem(false);
      }
    } catch {}
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    if (!ticket) return;
    try {
      const res = await deleteChecklistItem(ticket._id, itemId);
      if (res.success) updateTicketLocal(ticket._id, { checklist: res.data });
    } catch {}
  };

  const handleSaveEdit = async () => {
    if (!ticket) return;
    if (editTitle.trim() === ticket.title && editDesc === (ticket.description || '')) {
      setIsEditing(false);
      return;
    }
    setSaving(true);
    try {
      const payload = { title: editTitle.trim(), description: editDesc };
      const res = await apiUpdateTicket(ticket._id, payload);
      if (res.success) {
        updateTicketLocal(ticket._id, payload);
        setIsEditing(false);
      }
    } finally { setSaving(false); }
  };

  const handleQuickUpdate = async (payload: Partial<Ticket>) => {
    if (!ticket) return;
    setSaving(true);
    try {
      const res = await apiUpdateTicket(ticket._id, payload);
      if (res.success) {
        updateTicketLocal(ticket._id, res.data || payload);
        setTicket((prev) => (prev ? { ...prev, ...(res.data || payload) } : prev));
      }
    } finally { setSaving(false); }
  };

  const handleAutoSave = async (payload: Partial<Ticket>) => {
    if (!ticket) return;
    // Don't save if nothing changed
    const field = Object.keys(payload)[0];
    const currentVal = (ticket as any)[field];
    const newVal = Object.values(payload)[0];
    if (currentVal === newVal) return;

    setSaving(true);
    try {
      const res = await apiUpdateTicket(ticket._id, payload);
      if (res.success) {
        updateTicketLocal(ticket._id, res.data || payload);
        setTicket((prev) => (prev ? { ...prev, ...(res.data || payload) } : prev));
      }
    } catch {} finally { setSaving(false); }
  };

  // Debounced auto-save effect
  useEffect(() => {
    if (!ticket || !isEditing) return;
    
    const handler = setTimeout(() => {
      if (editTitle.trim() !== ticket.title) {
        handleAutoSave({ title: editTitle.trim() });
      }
      if (editDesc !== (ticket.description || '')) {
        handleAutoSave({ description: editDesc });
      }
    }, 500); // 500ms debounce

    return () => clearTimeout(handler);
  }, [editTitle, editDesc, isEditing]);

  const handleToggleAssignee = async (userId: string) => {
    if (!ticket) return;
    const currentAssigneeIds = (ticket.assignedUsers || []).map(u => typeof u === 'string' ? u : u._id);
    const exists = currentAssigneeIds.includes(userId);
    
    const newAssigneeIds = exists
      ? currentAssigneeIds.filter(id => id !== userId)
      : [...currentAssigneeIds, userId];
    
    await handleQuickUpdate({ assignedUsers: newAssigneeIds as any });
  };

  const handleDelete = async () => {
    if (!ticket || !confirm('Move this ticket to history? You can restore it within 35 days.')) return;
    try {
      await apiDeleteTicket(ticket._id);
      deleteTicketAction(ticket._id);
      onClose();
    } catch {}
  };

  if (!ticketId || !ticket) return null;

  const pc = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.MEDIUM;
  const currentScope = SCOPE_OPTIONS.find(s => s.value === (ticket as any).scope) || SCOPE_OPTIONS[6];
  const doneCount = ticket.checklist?.filter(i => i.isDone).length || 0;
  const totalCount = ticket.checklist?.length || 0;
  const percent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const dueDateObj = ticket.dueDate ? new Date(ticket.dueDate) : null;
  const isOverdue = dueDateObj && isPast(dueDateObj) && !isToday(dueDateObj) && ticket.status !== 'DONE';
  const overduedays = isOverdue && dueDateObj ? differenceInDays(new Date(), dueDateObj) : 0;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-end">
      <div className="absolute inset-0 bg-black/20 dark:bg-black/50 backdrop-blur-sm" />
      
      <div 
        ref={modalRef}
        className="bg-card w-full max-w-[780px] h-full relative z-20 shadow-[0_0_60px_-15px_rgba(0,0,0,0.15)] flex flex-col font-inter border-l border-main overflow-hidden"
      >
        {/* Saving Indicator */}
        {saving && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#eaeff2] overflow-hidden z-50">
            <div className="h-full w-full bg-gradient-to-r from-[#005bc4] to-[#4388fd] animate-pulse" />
          </div>
        )}

        {/* Header */}
        <div className="px-8 py-5 flex items-center justify-between border-b border-main bg-card sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={onClose} className="w-9 h-9 flex items-center justify-center hover:bg-input rounded-lg text-muted transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <span className="text-[11px] font-semibold text-[var(--accent)] bg-[#005bc4]/5 px-2 py-0.5 rounded">
                INF-{ticket._id.substring(0, 6).toUpperCase()}
              </span>
            </div>
            {saving && <Loader2 className="w-4 h-4 text-[var(--accent)] animate-spin" />}
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => isEditing ? handleSaveEdit() : setIsEditing(true)}
              className={`h-9 px-4 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${isEditing ? 'bg-accent text-white' : 'bg-input text-muted hover:opacity-80'}`}
            >
              <Edit2 className="w-3.5 h-3.5" />
              {isEditing ? 'Save' : 'Edit'}
            </button>
            <button onClick={handleDelete} className="w-9 h-9 flex items-center justify-center hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg text-muted hover:text-red-500 transition-colors">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-10 space-y-10">
          
          {/* Title & Description */}
          <div className="space-y-8">
            <div className="group/item relative">
              <textarea 
                className="w-full text-4xl font-black bg-transparent border-none outline-none text-main placeholder:text-[var(--text-muted)] transition-all px-0 overflow-hidden resize-none min-h-[48px] leading-tight"
                rows={1}
                value={editTitle}
                onChange={e => {
                  setEditTitle(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = e.target.scrollHeight + 'px';
                }}
                onBlur={() => handleAutoSave({ title: editTitle.trim() })}
                onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                placeholder="Ticket Title"
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 text-muted mb-1">
                <span className="text-[11px] font-black uppercase tracking-[0.2em]">Description</span>
                <div className="h-px flex-1 bg-[var(--border-main)]" />
              </div>
              <textarea 
                className="w-full h-auto min-h-[160px] bg-input border border-main rounded-2xl px-6 py-5 text-lg text-main focus:border-[var(--accent)] outline-none resize-none leading-relaxed transition-all shadow-inner font-medium"
                value={editDesc}
                placeholder="Describe your task in detail..."
                onChange={e => setEditDesc(e.target.value)}
                onBlur={() => handleAutoSave({ description: editDesc })}
              />
            </div>
          </div>

          {/* Overdue Warning */}
          {isOverdue && (
            <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-xl">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-700 dark:text-red-400">Overdue by {overduedays} day{overduedays !== 1 ? 's' : ''}</p>
                <p className="text-xs text-red-600/70 dark:text-red-500/60">Due: {dueDateObj ? format(dueDateObj, 'MMM dd, yyyy') : ''}</p>
              </div>
            </div>
          )}

          {/* Properties Grid */}
          <div className="flex flex-wrap gap-3">
            {/* Status */}
            <div className="relative flex-1 min-w-[140px]">
              <button 
                onClick={() => { closeAllPickers(); setShowStatusPicker(!showStatusPicker); }}
                className="w-full p-4 bg-input border border-main rounded-xl text-left hover:border-[var(--text-muted)] transition-all group">
                <span className="text-[10px] font-semibold text-muted uppercase tracking-wider block mb-1.5">Status</span>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-main">{ticket.status}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-muted transition-transform ${showStatusPicker ? 'rotate-180' : ''}`} />
                </div>
              </button>
              {showStatusPicker && (
                <div data-picker-dropdown className="absolute top-full left-0 right-0 mt-2 bg-card border border-main rounded-xl shadow-xl z-50 p-1.5 overflow-hidden">
                  {(columns.length > 0 ? columns.map(c => c.name) : ['TO DO', 'IN PROGRESS', 'QA', 'DONE']).map(s => (
                    <button key={s} onClick={() => { handleQuickUpdate({ status: s }); setShowStatusPicker(false); }} className={`w-full px-3 py-2.5 text-left text-xs font-semibold rounded-lg transition-all ${ticket.status === s ? 'bg-accent text-white' : 'text-main hover:bg-input'}`}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Priority */}
            <div className="relative flex-1 min-w-[140px]">
              <button 
                onClick={() => { closeAllPickers(); setShowPriorityPicker(!showPriorityPicker); }}
                className="w-full p-4 bg-input border border-main rounded-xl text-left hover:border-[var(--text-muted)] transition-all">
                <span className="text-[10px] font-semibold text-muted uppercase tracking-wider block mb-1.5">Priority</span>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${pc.dot}`} />
                    <span className={`text-xs font-bold ${pc.text}`}>{pc.label}</span>
                  </div>
                  <ChevronDown className={`w-3.5 h-3.5 text-muted transition-transform ${showPriorityPicker ? 'rotate-180' : ''}`} />
                </div>
              </button>
              {showPriorityPicker && (
                <div data-picker-dropdown className="absolute top-full left-0 right-0 mt-2 bg-card border border-main rounded-xl shadow-xl z-50 p-1.5 overflow-hidden">
                  {Object.entries(PRIORITY_CONFIG).map(([key, cfg]) => (
                    <button 
                      key={key} 
                      onClick={() => { handleQuickUpdate({ priority: key as any }); setShowPriorityPicker(false); }} 
                      className={`w-full px-3 py-2.5 text-left text-xs font-semibold rounded-lg transition-all flex items-center gap-2.5 ${ticket.priority === key ? 'bg-accent text-white' : 'text-main hover:bg-input'}`}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${ticket.priority === key ? 'ring-2 ring-white/30' : ''}`} />
                      {cfg.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scope */}
            <div className="relative flex-1 min-w-[140px]">
              <button 
                onClick={() => { closeAllPickers(); setShowScopePicker(!showScopePicker); }}
                className="w-full p-4 bg-input border border-main rounded-xl text-left hover:border-[var(--text-muted)] transition-all">
                <span className="text-[10px] font-semibold text-muted uppercase tracking-wider block mb-1.5">Scope</span>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-main flex items-center gap-2">
                    <currentScope.icon className="w-3.5 h-3.5 text-muted" />
                    {currentScope.label}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-muted transition-transform ${showScopePicker ? 'rotate-180' : ''}`} />
                </div>
              </button>
              {showScopePicker && (
                <div data-picker-dropdown className="absolute top-full left-0 right-0 mt-2 bg-card border border-main rounded-xl shadow-xl z-50 p-1.5">
                  {SCOPE_OPTIONS.map(opt => (
                    <button key={opt.value} onClick={() => { handleQuickUpdate({ scope: opt.value } as any); setShowScopePicker(false); }} className="w-full px-3 py-2.5 text-left text-xs font-semibold rounded-lg transition-all flex items-center gap-2.5 text-main hover:bg-input">
                      <opt.icon className="w-3.5 h-3.5 text-muted" />
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Due Date */}
            <div className="relative flex-1 min-w-[140px]">
              <button 
                onClick={() => { closeAllPickers(); setEditingDate(editingDate === 'due' ? null : 'due'); }}
                className={`w-full p-4 border rounded-xl text-left hover:border-[var(--text-muted)] transition-all ${isOverdue ? 'bg-red-50 dark:bg-red-950/10 border-red-200 dark:border-red-900/50' : 'bg-input border-main'}`}
              >
                <span className="text-[10px] font-semibold text-muted uppercase tracking-wider block mb-1.5">Due Date</span>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${isOverdue ? 'text-red-600' : 'text-main'}`}>
                    {ticket.dueDate ? format(new Date(ticket.dueDate), 'MMM dd') : 'Not set'}
                  </span>
                  <CalendarIcon className="w-3.5 h-3.5 text-muted" />
                </div>
              </button>
              {editingDate === 'due' && (
                <div data-picker-dropdown className="absolute top-full left-0 right-0 mt-2 bg-card border border-main rounded-xl shadow-xl z-50 p-3">
                  <input 
                    type="date" autoFocus
                    className="w-full h-10 bg-input border border-main rounded-lg px-3 text-sm outline-none focus:border-[var(--accent)]"
                    onChange={(e) => { handleQuickUpdate({ dueDate: e.target.value }); setEditingDate(null); }}
                    defaultValue={ticket.dueDate ? new Date(ticket.dueDate).toISOString().split('T')[0] : ''}
                  />
                </div>
              )}
            </div>

            {/* Assigned Members */}
            <div className="relative flex-1 min-w-[140px]">
              <button 
                onClick={() => { closeAllPickers(); setShowAssignPicker(!showAssignPicker); }}
                className="w-full p-4 bg-input border border-main rounded-xl text-left hover:border-[var(--text-muted)] transition-all">
                <span className="text-[10px] font-semibold text-muted uppercase tracking-wider block mb-1.5 flex justify-between">
                  Assigned 
                  <span className="bg-[var(--border-main)] text-muted px-1.5 rounded">{ticket.assignedUsers?.length || 0}</span>
                </span>
                <div className="flex items-center -space-x-1.5 overflow-hidden">
                  {(ticket.assignedUsers || []).length > 0 ? (
                    (ticket.assignedUsers || []).map(u => {
                      const member = typeof u === 'string' ? orgMembers.find(m => m._id === u) : u;
                      return member ? (
                        <div key={member._id} className="w-6 h-6 rounded-full bg-[#005bc4] text-white flex items-center justify-center text-[9px] font-bold shrink-0 border border-white dark:border-[#161b22] shadow-sm ring-1 ring-black/5" title={`${member.firstName} ${member.lastName}`}>
                          {member.firstName.charAt(0)}{member.lastName.charAt(0)}
                        </div>
                      ) : null;
                    })
                  ) : (
                    <span className="text-xs font-bold text-muted pl-1">Unassigned</span>
                  )}
                </div>
              </button>
              {showAssignPicker && (
                <div data-picker-dropdown className="absolute top-full right-0 mt-2 w-64 max-h-72 flex flex-col bg-card border border-main rounded-xl shadow-2xl z-50 p-1.5 overflow-hidden">
                  <div className="p-2 border-b border-main">
                     <div className="relative">
                       <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                       <input 
                         placeholder="Search members..." 
                         className="w-full bg-input border border-main rounded-lg pl-8 pr-3 py-1.5 text-[11px] outline-none focus:border-[var(--accent)]"
                       />
                     </div>
                  </div>
                  <div className="flex-1 overflow-y-auto custom-scrollbar p-1">
                    {orgMembers.length === 0 ? (
                      <div className="p-4 text-xs text-center text-slate-500 font-medium">No team members found</div>
                    ) : (
                      orgMembers.map((member: any) => {
                        const isAssigned = (ticket.assignedUsers || []).some(u => (typeof u === 'string' ? u : u._id) === member._id);
                        return (
                          <button 
                            key={member._id} 
                            onClick={() => handleToggleAssignee(member._id)}
                            className="w-full px-2 py-2 text-left text-xs font-semibold rounded-lg transition-all flex items-center justify-between text-main hover:bg-input mb-0.5 last:mb-0"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center text-[10px] font-bold border border-blue-200 dark:border-blue-800/50">
                                {member.firstName.charAt(0)}{member.lastName.charAt(0)}
                              </div>
                              <div className="flex flex-col">
                                <span>{member.firstName} {member.lastName}</span>
                                <span className="text-[10px] font-medium text-slate-400">{member.email}</span>
                              </div>
                            </div>
                            {isAssigned && (
                              <div className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center">
                                 <CheckCircle2 className="w-3 h-3 text-white" />
                              </div>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Checklist Progress */}
          {totalCount > 0 && (
            <div className="bg-input p-4 rounded-xl border border-main">
              <div className="flex justify-between items-center text-xs mb-2">
                <span className="font-semibold text-muted">Progress</span>
                <span className={`font-bold ${percent === 100 ? 'text-emerald-600' : 'text-[var(--accent)]'}`}>{percent}%</span>
              </div>
              <div className="w-full bg-[var(--border-main)] rounded-full h-2">
                <div 
                  className={`h-2 rounded-full transition-all duration-700 ${percent === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-[#005bc4] to-[#4388fd]'}`} 
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="text-[11px] text-muted mt-2">{doneCount} of {totalCount} completed</p>
            </div>
          )}

          {/* Tabs */}
          <div className="border-b border-main">
            <div className="flex gap-6">
              {(['checklist', 'comments', 'activity'] as const).map(tab => (
                <button 
                  key={tab} 
                  onClick={() => setActiveTab(tab)} 
                  className={`text-sm font-semibold pb-3 capitalize border-b-2 transition-all ${activeTab === tab ? 'text-[var(--accent)] border-[var(--accent)]' : 'text-muted border-transparent hover:text-main'}`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          <div className="min-h-[300px]">
            {activeTab === 'checklist' && (
              <div className="space-y-3">
                {/* Add Item */}
                <button onClick={() => setIsAddingItem(!isAddingItem)} className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)] hover:opacity-80 transition-colors">
                  <Plus className="w-4 h-4" /> Add item
                </button>

                {isAddingItem && (
                  <div className="flex gap-2 items-start">
                    <textarea
                      autoFocus
                      rows={3}
                      className="flex-1 min-h-[88px] bg-input border border-main rounded-lg px-4 py-2.5 text-sm text-main outline-none focus:border-[var(--accent)] placeholder:text-[var(--text-muted)] resize-none leading-6"
                      placeholder={"What needs to be done?\nPress Shift+Enter for a., b. key points"}
                      value={newChecklistItem}
                      onChange={e => setNewChecklistItem(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (e.shiftKey) {
                            setNewChecklistItem((prev) => appendChecklistSubpoint(prev));
                            return;
                          }
                          handleAddChecklistItem();
                        }
                      }}
                    />
                    <button onClick={() => handleAddChecklistItem()} className="h-10 mt-1 px-5 bg-accent text-white rounded-lg text-xs font-semibold hover:opacity-90">Add</button>
                  </div>
                )}
                {isAddingItem && <p className="text-[11px] text-muted -mt-1">Press `Enter` to add the item. Press `Shift+Enter` to add indented key points inside that same checklist item.</p>}

                {/* Checklist Items */}
                {ticket.checklist?.map((item: any) => (
                  <div
                    key={item._id} 
                    className={`flex items-start gap-5 p-5 rounded-2xl border transition-all group ${item.isDone ? 'bg-emerald-50/20 dark:bg-emerald-500/5 border-emerald-100/50 dark:border-emerald-500/20' : 'bg-card border-main hover:border-[var(--accent)]/40 shadow-sm'}`}
                  >
                    <button 
                      disabled={savingChecklist === item._id}
                      onClick={() => handleToggleChecklist(item._id, !!item.isDone)}
                      className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-all shrink-0 ${item.isDone ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'border-main bg-card hover:border-[var(--accent)]'}`}
                    >
                      {savingChecklist === item._id ? <Loader2 className="w-4 h-4 animate-spin" /> : item.isDone ? <CheckCircle2 className="w-4 h-4" /> : null}
                    </button>
                    
                    <div className="flex-1 min-w-0">
                      {editingChecklistItem === item._id ? (
                        <textarea
                          autoFocus
                          rows={Math.max(2, editChecklistValue.split('\n').length)}
                          className="w-full bg-input border-b-2 border-[var(--accent)] px-1 py-1 text-base font-bold text-main outline-none resize-none leading-6"
                          value={editChecklistValue}
                          onChange={e => setEditChecklistValue(e.target.value)}
                          onBlur={() => handleRenameChecklistItem(item._id)}
                          onKeyDown={e => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            if (e.shiftKey) {
                              setEditChecklistValue((prev) => appendChecklistSubpoint(prev));
                              return;
                            }
                            handleRenameChecklistItem(item._id);
                          }}
                        />
                      ) : (
                        <span
                          onClick={() => { setEditingChecklistItem(item._id); setEditChecklistValue(item.title); }}
                          className={`text-[15px] font-bold cursor-text transition-all whitespace-pre-wrap leading-6 ${item.isDone ? 'text-muted line-through decoration-2' : 'text-main'}`}
                        >
                          {item.title}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setEditingChecklistItem(item._id); setEditChecklistValue(item.title); }} className="p-1.5 hover:bg-input rounded-md text-muted hover:text-[var(--accent)] transition-colors">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => handleDeleteChecklistItem(item._id)} className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-md text-muted hover:text-red-500 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {totalCount === 0 && !isAddingItem && (
                  <div className="py-16 text-center bg-input rounded-xl border border-dashed border-main">
                    <CheckSquare className="w-10 h-10 text-[var(--border-main)] mx-auto mb-3" />
                    <p className="text-sm font-semibold text-muted">No checklist items yet</p>
                    <p className="text-xs text-muted mt-1">Click "Add item" to get started</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'comments' && (
              <div className="py-16 text-center bg-input rounded-xl border border-dashed border-main">
                <MessageSquare className="w-10 h-10 text-[var(--border-main)] mx-auto mb-3" />
                <p className="text-sm font-semibold text-muted">No comments yet</p>
                <p className="text-xs text-muted mt-1">Start the conversation below</p>
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="space-y-4">
                <div className="flex gap-4 items-start p-5 bg-input rounded-xl border border-main">
                  <div className="w-10 h-10 rounded-lg bg-[var(--border-main)] flex items-center justify-center text-[var(--accent)] shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-main">Ticket created</p>
                    <p className="text-xs text-muted mt-0.5">
                      {format(new Date(ticket.createdAt), 'MMMM dd, yyyy · HH:mm')}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Input */}
        <div className="p-5 bg-input border-t border-main shrink-0">
          <div className="flex gap-3">
            <input 
              className="flex-1 h-11 bg-card border border-main rounded-xl px-4 text-sm text-main outline-none focus:border-[var(--accent)] placeholder:text-[var(--text-muted)]"
              placeholder="Write a comment..."
            />
            <button className="h-11 px-6 bg-blue-600 text-white rounded-xl font-semibold text-sm shadow-md shadow-blue-500/10 hover:bg-blue-700 transition-all">
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
