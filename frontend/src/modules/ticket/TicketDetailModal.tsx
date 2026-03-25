import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  CheckCircle2, Plus, Trash2, Activity, Edit2,
  Loader2, ChevronDown, Share2,
  MessageSquare, Server, Layout, Database,
  Terminal, Shield, Brain, Search, X,
  ShieldCheck, Settings, Figma, FileText, UserPlus
} from 'lucide-react';
import { ShareTicketModal } from './ShareTicketModal';
import { useTicketStore } from '../../store/ticketStore';
import { useProjectStore } from '../../store/projectStore';
import { useAuthStore } from '../../store/authStore';
import { useMetadataStore } from '../../store/metadataStore';
import { CustomDatePicker } from '../../components/ui/CustomCalendar';
import { 
  updateTicket as apiUpdateTicket, 
  deleteTicket as apiDeleteTicket,
  addChecklistItem,
  updateChecklistItem,
  toggleChecklistItem,
  deleteChecklistItem,
  addComment,
  deleteComment,
  uploadAttachments
} from '../../services/ticket.service';
import { getMembers } from '../../services/organization.service';
import { format, differenceInDays } from 'date-fns';
import type { Ticket } from '../../types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Props {
  ticketId: string | null;
  onClose: () => void;
}

// Helper to map backend icons to Lucide components
const ICON_MAP: Record<string, React.FC<any>> = {
  Layout, Server, Database, Terminal, Shield, Brain, MessageSquare, Activity, Plus,
  ShieldCheck, Settings, Figma
};

// Helper to get priority theme
const getPriorityTheme = (p: string, priorities: any[]) => {
  const meta = priorities.find(m => m.name === p);
  if (!meta) return { label: p, dot: 'bg-slate-500', bg: 'bg-slate-50', text: 'text-slate-700' };
  
  const color = meta.color || 'bg-blue-500';
  const base = color.split('-')[1] || 'blue';
  return {
    label: meta.label,
    dot: color,
    bg: `bg-${base}-50 dark:bg-${base}-950/20`,
    text: `text-${base}-700 dark:text-${base}-400`
  };
};

const appendChecklistSubpoint = (value: string) => {
  const lines = value.split('\n');
  const existingSubpoints = lines.slice(1).filter((line) => line.trim().length > 0).length;
  const nextLabel = String.fromCharCode(97 + existingSubpoints);
  return `${value}\n   ${nextLabel}. `;
};

export const TicketDetailModal = ({ ticketId, onClose }: Props) => {
  const { user } = useAuthStore();
  const { tickets, updateTicketLocal, deleteTicketAction } = useTicketStore();
  const { columns } = useProjectStore();
  const { priorities, scopes, fetchMetadata, createMetadata, seedMetadata } = useMetadataStore();
  
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [editingChecklistItem, setEditingChecklistItem] = useState<string | null>(null);
  const [editChecklistValue, setEditChecklistValue] = useState('');
  const [showPriorityPicker, setShowPriorityPicker] = useState(false);
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const [showScopePicker, setShowScopePicker] = useState(false);
  const [showAssignPicker, setShowAssignPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [newCommentText, setNewCommentText] = useState('');
  const [isAddingComment, setIsAddingComment] = useState(false);
  const [newPriorityName, setNewPriorityName] = useState('');
  const [isAddingPriority, setIsAddingPriority] = useState(false);
  const [newScopeName, setNewScopeName] = useState('');
  const [isAddingScope, setIsAddingScope] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberResults, setMemberResults] = useState<any[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  // Click outside handler — close modal
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (fullscreenImage || showShare) return;
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose, fullscreenImage, showShare]);

  const closeAllPickers = () => {
    setShowPriorityPicker(false);
    setShowStatusPicker(false);
    setShowScopePicker(false);
    setShowAssignPicker(false);
    setIsAddingPriority(false);
    setIsAddingScope(false);
  };

  // Close all picker dropdowns
  useEffect(() => {
    function handleModalClick(event: MouseEvent) {
      const target = event.target as HTMLElement;
      // Close all pickers if clicking outside any picker dropdown or its trigger
      if (!target.closest('[data-picker-dropdown]') && !target.closest('[data-picker-trigger]')) {
        closeAllPickers();
      }
    }
    const el = modalRef.current;
    if (el) el.addEventListener('mousedown', handleModalClick);
    return () => { if (el) { el.removeEventListener('mousedown', handleModalClick); } };
  }, [modalRef]);

  useEffect(() => {
    fetchMetadata().then(() => {
      if (priorities.length === 0 && scopes.length === 0) seedMetadata();
    });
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

  const handleToggleChecklist = async (itemId: string, currentDone: boolean) => {
    if (!ticket) return;
    const newDone = !currentDone;
    const updatedChecklist = (ticket.checklist || []).map(item => item._id === itemId ? { ...item, isDone: newDone } : item);
    updateTicketLocal(ticket._id, { checklist: updatedChecklist });
    setTicket(prev => prev ? { ...prev, checklist: updatedChecklist } : null);
    try {
      const res: any = await toggleChecklistItem(ticket._id, itemId);
      if (res.success) updateTicketLocal(ticket._id, { checklist: res.data });
    } catch {
      const reverted = (ticket.checklist || []).map(item => item._id === itemId ? { ...item, isDone: currentDone } : item);
      updateTicketLocal(ticket._id, { checklist: reverted });
      setTicket(prev => prev ? { ...prev, checklist: reverted } : null);
    } finally { }
  };

  const handleRenameChecklistItem = async (itemId: string) => {
    if (!ticket || !editChecklistValue.trim()) { setEditingChecklistItem(null); return; }
    try {
      const res: any = await updateChecklistItem(ticket._id, itemId, { title: editChecklistValue.trim() });
      if (res.success) updateTicketLocal(ticket._id, { checklist: res.data });
      setEditingChecklistItem(null);
    } finally { }
  };

  const handleAddChecklistItem = async (e?: any, keepOpen = false) => {
    if (e) e.preventDefault();
    if (!ticket || !newChecklistItem.trim()) return;
    try {
      const res: any = await addChecklistItem(ticket._id, newChecklistItem.trim());
      if (res.success) {
        updateTicketLocal(ticket._id, { checklist: res.data });
        setNewChecklistItem('');
        if (!keepOpen) setIsAddingItem(false);
      }
    } catch {}
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    if (!ticket) return;
    try {
      const res: any = await deleteChecklistItem(ticket._id, itemId);
      if (res.success) updateTicketLocal(ticket._id, { checklist: res.data });
    } catch {}
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!ticket || !e.target.files?.length) return;
    setUploadingImages(true);
    const formData = new FormData();
    for (let i = 0; i < e.target.files.length; i++) {
       formData.append('attachments', e.target.files[i]);
    }
    formData.append('ticketId', ticket._id);
    try {
      const res: any = await uploadAttachments(formData);
      if (res.success) {
        const newFiles = [...(ticket.attachedFiles || []), ...res.data];
        const updateRes: any = await apiUpdateTicket(ticket._id, { attachedFiles: newFiles });
        if (updateRes.success) {
          updateTicketLocal(ticket._id, { attachedFiles: newFiles });
        }
      }
    } catch {}
    finally { setUploadingImages(false); }
  };

  // Fetch organization members for assign picker
  const fetchMembers = useCallback(async (search: string) => {
    setLoadingMembers(true);
    try {
      const res: any = await getMembers(search);
      if (res.success) setMemberResults(res.data || []);
    } catch {}
    finally { setLoadingMembers(false); }
  }, []);

  useEffect(() => {
    if (showAssignPicker) {
      fetchMembers(memberSearch);
    }
  }, [showAssignPicker, memberSearch, fetchMembers]);

  const handleAssignUser = async (userId: string) => {
    if (!ticket) return;
    const currentIds = (ticket.assignedUsers || []).map((u: any) => u._id || u);
    if (currentIds.includes(userId)) return;
    const newIds = [...currentIds, userId];
    try {
      const res: any = await apiUpdateTicket(ticket._id, { assignedUsers: newIds });
      if (res.success) {
        updateTicketLocal(ticket._id, res.data);
        setTicket(res.data);
      }
    } catch {}
  };

  const handleRemoveAssign = async (userId: string) => {
    if (!ticket) return;
    const currentIds = (ticket.assignedUsers || []).map((u: any) => u._id || u);
    const newIds = currentIds.filter((id: string) => id !== userId);
    try {
      const res: any = await apiUpdateTicket(ticket._id, { assignedUsers: newIds });
      if (res.success) {
        updateTicketLocal(ticket._id, res.data);
        setTicket(res.data);
      }
    } catch {}
  };

  const handleRemoveAttachment = async (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    if (!ticket) return;
    const currentFiles = ticket.attachedFiles || [];
    const newFiles = currentFiles.filter((_, i) => i !== index);
    try {
      const res: any = await apiUpdateTicket(ticket._id, { attachedFiles: newFiles });
      if (res.success) {
        updateTicketLocal(ticket._id, { attachedFiles: newFiles });
        setTicket(res.data);
      }
    } catch {}
  };

  const isPdf = (file: any) => {
    const url = typeof file === 'string' ? file : file.url;
    return url?.toLowerCase().endsWith('.pdf');
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !newCommentText.trim()) return;
    setIsAddingComment(true);
    try {
      const res: any = await addComment(ticket._id, newCommentText.trim());
      if (res.success) {
        updateTicketLocal(ticket._id, { comments: res.data });
        setNewCommentText('');
      }
    } catch {}
    finally { setIsAddingComment(false); }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!ticket) return;
    try {
      const res: any = await deleteComment(ticket._id, commentId);
      if (res.success) {
        updateTicketLocal(ticket._id, { comments: res.data });
        setTicket(prev => prev ? { ...prev, comments: res.data } : null);
      }
    } catch {}
  };

  const handleQuickUpdate = async (updates: Partial<Ticket>) => {
    if (!ticket) return;
    setSaving(true);
    try {
      const res: any = await apiUpdateTicket(ticket._id, updates);
      if (res.success) {
        updateTicketLocal(ticket._id, res.data);
        setTicket(res.data);
      }
    } catch {}
    finally { setSaving(false); closeAllPickers(); }
  };

  const handleAutoSave = (updates: Partial<Ticket>) => {
    if (!ticket) return;
    handleQuickUpdate(updates);
  };

  const handleSaveEdit = async () => {
    if (!ticket) return;
    await handleQuickUpdate({ title: editTitle, description: editDesc });
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (!ticket) return;
    if (window.confirm('Are you sure you want to delete this ticket?')) {
      try {
        await apiDeleteTicket(ticket._id);
        deleteTicketAction(ticket._id);
        onClose();
      } catch {}
    }
  };

  if (!ticketId || !ticket) return null;

  const progress = ticket.checklist?.length 
    ? Math.round((ticket.checklist.filter(c => c.isDone).length / ticket.checklist.length) * 100) 
    : 0;

  const prioTheme = getPriorityTheme(ticket.priority, priorities);
  const currentStatus = columns.find(c => c.name.toUpperCase() === (ticket.status || 'TO DO').toUpperCase()) || columns[0];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-end animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      
      {fullscreenImage && (
        <div className="fixed inset-0 z-[200] bg-black/90 flex items-center justify-center p-10 animate-in zoom-in duration-300">
          <button onClick={() => setFullscreenImage(null)} className="absolute top-10 right-10 text-white hover:text-blue-400 transition-colors">
            <X className="w-10 h-10" />
          </button>
          <img src={fullscreenImage} alt="Fullscreen" className="max-w-full max-h-full object-contain shadow-2xl" />
        </div>
      )}
      
      <div ref={modalRef} className="absolute top-0 right-0 h-full w-full max-w-[950px] bg-card border-l border-main shadow-[0_0_50px_-12px_rgba(0,0,0,0.25)] flex flex-col z-20 animate-in slide-in-from-right duration-500 ease-out fill-mode-forwards">
        {saving && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500/10 overflow-hidden z-50">
            <div className="h-full bg-blue-500 animate-shimmer" style={{ width: '40%' }} />
          </div>
        )}

        <div className="px-6 py-4 flex items-center justify-between border-b border-main bg-card/80 backdrop-blur-md sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center hover:bg-input rounded-full text-muted transition-all active:scale-90">
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black tracking-tighter text-blue-500 bg-blue-500/10 px-2.5 py-1 rounded-full border border-blue-500/20">
                INF-{ticket._id.substring(0, 7).toUpperCase()}
              </span>
              {saving && <Loader2 className="w-3 h-3 text-blue-500 animate-spin" />}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowShare(true)} 
              className="w-10 h-10 flex items-center justify-center hover:bg-input rounded-2xl text-muted transition-all active:scale-90 border border-main"
              title="Share Ticket"
            >
              <Share2 className="w-5 h-5 text-blue-600" />
            </button>
            <div className="w-px h-4 bg-border-main mx-1" />
            <button onClick={() => isEditing ? handleSaveEdit() : setIsEditing(true)} className={cn("h-10 px-5 rounded-2xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2", isEditing ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "bg-input text-main hover:bg-main border border-main")}>
              <Edit2 className="w-3.5 h-3.5" />
              {isEditing ? 'Save Changes' : 'Edit'}
            </button>
            <div className="w-px h-4 bg-border-main mx-1" />
            <button onClick={handleDelete} className="w-10 h-10 flex items-center justify-center hover:bg-red-500 hover:text-white rounded-2xl text-muted transition-all active:scale-90 border border-main">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-10 space-y-8 text-main">
          
          <div className="space-y-6">
            <textarea 
              className="w-full text-5xl font-black bg-transparent border-none outline-none text-main placeholder:text-muted/30 transition-all px-0 overflow-hidden resize-none min-h-[60px] leading-[1.1] tracking-tight"
              rows={1}
              value={editTitle}
              onChange={e => {
                setEditTitle(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = e.target.scrollHeight + 'px';
              }}
              onBlur={() => handleAutoSave({ title: editTitle.trim() })}
              placeholder="Job Title"
            />

            <div className="space-y-3">
              <div className="flex items-center gap-3 text-muted/50 mb-1">
                <span className="text-[9px] font-black uppercase tracking-[0.25em]">Notes & Context</span>
                <div className="h-[1px] flex-1 bg-border-main" />
              </div>
              <textarea 
                className="w-full min-h-[80px] bg-input/40 border border-main rounded-2xl px-5 py-3 text-sm text-main focus:bg-input focus:border-blue-500/50 outline-none resize-none leading-relaxed transition-all font-medium placeholder:text-muted/30"
                value={editDesc}
                placeholder="Add some notes about this task..."
                onChange={e => setEditDesc(e.target.value)}
                onBlur={() => handleAutoSave({ description: editDesc })}
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center text-muted mb-1">
              <span className="text-[11px] font-black uppercase tracking-[0.2em] flex items-center gap-2">Attachments <span className="bg-input border border-main px-1.5 py-0.5 rounded text-[10px]">{ticket.attachedFiles?.length || 0}/10</span></span>
              <div className="h-px flex-1 bg-border-main mx-3" />
              <label className="cursor-pointer">
                <span className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1">
                  {uploadingImages ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Add File
                </span>
                <input type="file" className="hidden" multiple accept="image/*,application/pdf" onChange={handleFileUpload} />
              </label>
            </div>
            
            <div className="flex flex-wrap gap-4">
              {(ticket.attachedFiles || []).map((file: any, i) => {
                const fileUrl = typeof file === 'string' ? file : file.url;
                const fullUrl = fileUrl?.startsWith('/') ? `http://localhost:5000${fileUrl}` : fileUrl;
                if (isPdf(file)) {
                  return (
                    <div key={i} className="group relative w-32 h-32">
                      <a href={fullUrl} target="_blank" rel="noopener noreferrer" className="w-full h-full rounded-3xl overflow-hidden border border-main bg-input hover:border-blue-500/50 transition-all cursor-pointer shadow-sm flex flex-col items-center justify-center gap-2">
                        <FileText className="w-10 h-10 text-red-500 group-hover:scale-110 transition-transform" />
                        <span className="text-[9px] font-bold text-muted uppercase tracking-wider">PDF File</span>
                      </a>
                      <button 
                        onClick={(e) => handleRemoveAttachment(e, i)}
                        className="absolute -top-2 -right-2 w-7 h-7 bg-red-500 text-white rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-lg active:scale-95 z-10 hover:bg-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }
                return (
                  <div key={i} className="group relative w-32 h-32">
                    <div className="w-full h-full rounded-3xl overflow-hidden border border-main bg-input hover:border-blue-500/50 transition-all cursor-pointer shadow-sm" onClick={() => setFullscreenImage(fullUrl)}>
                      <img src={fullUrl} alt="Attached" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                        <Search className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-all" />
                      </div>
                    </div>
                    <button 
                      onClick={(e) => handleRemoveAttachment(e, i)}
                      className="absolute -top-2 -right-2 w-7 h-7 bg-red-500 text-white rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-lg active:scale-95 z-10 hover:bg-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-2 relative" data-picker-dropdown="status">
               <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">Status</label>
               <button 
                data-picker-trigger
                onClick={() => setShowStatusPicker(!showStatusPicker)}
                className="w-full h-12 bg-input border border-main rounded-2xl px-4 flex items-center justify-between hover:border-blue-500/50 transition-all"
               >
                 <div className="flex items-center gap-2 pointer-events-none">
                   <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                   <span className="text-xs font-black uppercase">{ticket.status || 'To Do'}</span>
                 </div>
                 <ChevronDown className={cn("w-4 h-4 text-muted transition-transform", showStatusPicker && "rotate-180")} />
               </button>
               {showStatusPicker && (
                 <div className="absolute top-full left-0 w-full mt-2 bg-card border border-main rounded-2xl shadow-2xl z-[60] py-2 animate-in fade-in slide-in-from-top-2">
                   {columns.map(col => (
                     <button key={col._id} onClick={() => handleQuickUpdate({ status: col.name.toUpperCase() })} className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors">
                       <div className={cn("w-1.5 h-1.5 rounded-full", (ticket.status || 'TO DO') === col.name.toUpperCase() ? "bg-blue-600" : "bg-slate-300")} />
                       <span className="text-xs font-bold uppercase">{col.name}</span>
                     </button>
                   ))}
                 </div>
               )}
            </div>

            <div className="space-y-2 relative" data-picker-dropdown="priority">
               <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">Priority</label>
               <button 
                data-picker-trigger
                onClick={() => setShowPriorityPicker(!showPriorityPicker)}
                className="w-full h-12 bg-input border border-main rounded-2xl px-4 flex items-center justify-between hover:border-blue-500/50 transition-all"
               >
                 <div className="flex items-center gap-2 pointer-events-none">
                   <div className={cn("w-2 h-2 rounded-full", prioTheme.dot)} />
                   <span className="text-xs font-black uppercase">{prioTheme.label}</span>
                 </div>
                 <ChevronDown className={cn("w-4 h-4 text-muted transition-transform", showPriorityPicker && "rotate-180")} />
               </button>
               {showPriorityPicker && (
                 <div className="absolute top-full left-0 w-full mt-2 bg-card border border-main rounded-2xl shadow-2xl z-[60] py-2 animate-in fade-in slide-in-from-top-2">
                    {priorities.map(p => (
                      <button key={p._id} onClick={() => handleQuickUpdate({ priority: p.name as any })} className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors">
                        <div className={cn("w-2 h-2 rounded-full", p.color)} />
                        <span className="text-xs font-bold uppercase">{p.label}</span>
                      </button>
                    ))}
                    <div className="border-t border-main mt-1 pt-1">
                      {isAddingPriority ? (
                        <div className="px-3 py-2 flex gap-2">
                          <input className="flex-1 bg-input border border-main rounded-lg px-2 py-1 text-xs outline-none" autoFocus placeholder="Name..." value={newPriorityName} onChange={e => setNewPriorityName(e.target.value)} onKeyDown={e => e.key === 'Enter' && createMetadata({ name: newPriorityName.toUpperCase(), label: newPriorityName, type: 'PRIORITY' }).then(() => { setNewPriorityName(''); setIsAddingPriority(false); })} />
                        </div>
                      ) : (
                        <button onClick={() => setIsAddingPriority(true)} className="w-full px-4 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/10 text-left">+ Add Custom</button>
                      )}
                    </div>
                 </div>
               )}
            </div>

            <div className="space-y-2 relative" data-picker-dropdown="scope">
               <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">Scope</label>
               <button 
                data-picker-trigger
                onClick={() => setShowScopePicker(!showScopePicker)}
                className="w-full h-12 bg-input border border-main rounded-2xl px-4 flex items-center justify-between hover:border-blue-500/50 transition-all"
               >
                 <div className="flex items-center gap-2 pointer-events-none">
                    {(() => {
                      const scopeItem = scopes.find(s => s.name === ticket.scope);
                      const IconComp = ICON_MAP[scopeItem?.icon as string || 'Activity'] || Activity;
                      return <IconComp className="w-3.5 h-3.5 text-slate-500" />;
                    })()}
                    <span className="text-xs font-black uppercase">{scopes.find(s => s.name === ticket.scope)?.label || 'General'}</span>
                 </div>
                 <ChevronDown className={cn("w-4 h-4 text-muted transition-transform", showScopePicker && "rotate-180")} />
               </button>
               {showScopePicker && (
                 <div className="absolute top-full left-0 w-full mt-2 bg-card border border-main rounded-2xl shadow-2xl z-[60] py-2 animate-in fade-in slide-in-from-top-2">
                   {scopes.map(s => {
                     const IconComp = ICON_MAP[s.icon || 'Activity'] || Activity;
                     return (
                       <button key={s._id} onClick={() => handleQuickUpdate({ scope: s.name as any })} className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors">
                         <IconComp className="w-3.5 h-3.5 text-slate-400" />
                         <span className="text-xs font-bold uppercase">{s.label}</span>
                       </button>
                     );
                   })}
                   <div className="border-t border-main mt-1 pt-1">
                      {isAddingScope ? (
                        <div className="px-3 py-2">
                          <input className="w-full bg-input border border-main rounded-lg px-2 py-1 text-xs outline-none" autoFocus placeholder="Scope Name..." value={newScopeName} onChange={e => setNewScopeName(e.target.value)} onKeyDown={e => e.key === 'Enter' && createMetadata({ name: newScopeName.toUpperCase(), label: newScopeName, type: 'SCOPE', icon: 'Activity' }).then(() => { setNewScopeName(''); setIsAddingScope(false); })} />
                        </div>
                      ) : (
                        <button onClick={() => setIsAddingScope(true)} className="w-full px-4 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/10 text-left">+ Add Scope</button>
                      )}
                    </div>
                 </div>
               )}
            </div>

            <div className="space-y-2 relative" data-picker-dropdown="date">
               <CustomDatePicker label="Due Date" value={ticket.dueDate || ''} onChange={(date: string) => handleQuickUpdate({ dueDate: date })} className="w-full min-h-[74px]" placeholder="Not set" />
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-10">
            <div className="flex-1 space-y-6">
               <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-input border border-main flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4 text-blue-600" />
                    </div>
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-muted/50">Objectives</h4>
                  </div>
                  <div className="flex items-center gap-3">
                     <span className="text-[10px] font-black text-muted uppercase">{progress}% Complete</span>
                     <div className="w-24 h-1.5 bg-input border border-main rounded-full overflow-hidden">
                        <div className="h-full bg-blue-600 transition-all duration-500 shadow-[0_0_8px_rgba(37,99,235,0.4)]" style={{ width: `${progress}%` }} />
                     </div>
                  </div>
               </div>

               <div className="space-y-3">
                 {(ticket.checklist || []).map(item => (
                   <div key={item._id} className="group relative flex items-start gap-3 p-4 bg-input/20 border border-main rounded-2xl hover:bg-input/40 transition-all">
                     <button onClick={() => handleToggleChecklist(item._id, item.isDone)} className={cn("mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all shadow-sm", item.isDone ? "bg-blue-600 border-blue-600 scale-110" : "bg-input border-main hover:border-blue-500/50")}>
                       {item.isDone && <CheckCircle2 className="w-4 h-4 text-white" />}
                     </button>
                     
                     {editingChecklistItem === item._id ? (
                       <input 
                        className="flex-1 bg-transparent border-none outline-none text-sm font-bold text-main" 
                        autoFocus 
                        value={editChecklistValue} 
                        onChange={e => setEditChecklistValue(e.target.value)} 
                        onBlur={() => handleRenameChecklistItem(item._id)}
                        onKeyDown={e => e.key === 'Enter' && handleRenameChecklistItem(item._id)}
                       />
                     ) : (
                       <span 
                        onClick={() => { setEditingChecklistItem(item._id); setEditChecklistValue(item.title); }}
                        className={cn("flex-1 text-sm font-bold cursor-text transition-all", item.isDone ? "text-muted line-through opacity-50" : "text-main")}
                       >
                         {item.title}
                       </span>
                     )}

                     <button onClick={(e) => { e.stopPropagation(); handleDeleteChecklistItem(item._id); }} className="opacity-0 group-hover:opacity-100 p-1.5 text-muted hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all active:scale-90">
                       <Trash2 className="w-3.5 h-3.5" />
                     </button>
                   </div>
                 ))}

                 {isAddingItem ? (
                   <div className="p-4 bg-input/40 border border-blue-500/30 rounded-2xl animate-in slide-in-from-bottom-2 duration-300">
                     <form onSubmit={handleAddChecklistItem} className="flex gap-3">
                       <input 
                        className="flex-1 bg-transparent border-none outline-none text-sm font-bold text-main placeholder:text-muted/40" 
                        autoFocus 
                        placeholder="Add objective..." 
                        value={newChecklistItem} 
                        onChange={e => setNewChecklistItem(e.target.value)} 
                        onKeyDown={e => {
                          if (e.key === 'Tab') {
                            e.preventDefault();
                            setNewChecklistItem(appendChecklistSubpoint(newChecklistItem));
                          }
                        }}
                       />
                       <div className="flex gap-2">
                         <button type="button" onClick={() => setIsAddingItem(false)} className="px-3 py-1.5 text-[10px] font-black uppercase text-muted hover:text-main">Cancel</button>
                         <button type="submit" className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-[10px] font-black uppercase shadow-lg shadow-blue-500/20">Add Task</button>
                       </div>
                     </form>
                   </div>
                 ) : (
                   <button onClick={() => setIsAddingItem(true)} className="w-full p-4 border border-dashed border-main rounded-2xl text-[11px] font-black uppercase tracking-widest text-muted hover:text-blue-600 hover:border-blue-600/50 hover:bg-blue-500/5 transition-all text-left flex items-center gap-3">
                     <Plus className="w-4 h-4" /> Add Objective
                   </button>
                 )}
               </div>
            </div>

            <div className="w-full lg:w-80 space-y-6">
              <div className="p-6 bg-input/20 border border-main rounded-[2rem] space-y-6">
                 <div className="flex items-center gap-3">
                   <div className="w-8 h-8 rounded-xl bg-blue-600/10 flex items-center justify-center">
                     <Activity className="w-4 h-4 text-blue-600" />
                   </div>
                   <h4 className="text-[10px] font-black uppercase tracking-widest text-muted/50">Mission Progress</h4>
                 </div>
                 
                 <div className="space-y-4">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                       <span className="text-muted">Status</span>
                       <span className="text-main uppercase">{currentStatus?.name || 'In Progress'}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold">
                       <span className="text-muted">Objectives</span>
                       <span className="text-main">{ticket.checklist?.filter(c => c.isDone).length || 0} of {ticket.checklist?.length || 0} achieved</span>
                    </div>
                    {ticket.dueDate && (
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-muted">Days Left</span>
                        <span className={cn("text-main", differenceInDays(new Date(ticket.dueDate), new Date()) < 3 && "text-red-500")}>
                          {differenceInDays(new Date(ticket.dueDate), new Date())}D
                        </span>
                      </div>
                    )}
                 </div>
                 
                 <div className="pt-6 border-t border-main">
                    <div className="flex items-center gap-2 text-[10px] font-black text-muted uppercase tracking-widest mb-3">Assigned Units</div>
                    <div className="flex flex-wrap gap-2">
                       {(ticket.assignedUsers || []).map((u: any, i) => (
                         <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-input border border-main rounded-xl text-xs font-bold text-main">
                            {(u.firstName || u.email)?.[0]}
                            <span>{u.firstName || u.email}</span>
                         </div>
                       ))}
                       <button data-picker-trigger onClick={() => setShowAssignPicker(!showAssignPicker)} className="w-8 h-8 rounded-xl border border-dashed border-main flex items-center justify-center text-muted hover:text-blue-600 hover:border-blue-600/50 transition-all"><UserPlus className="w-3.5 h-3.5" /></button>
                    </div>
                    {showAssignPicker && (
                      <div data-picker-dropdown className="mt-3 bg-card border border-main rounded-2xl shadow-2xl z-[60] py-2 animate-in fade-in slide-in-from-top-2 max-h-60 overflow-y-auto">
                        <div className="px-3 py-2 border-b border-main">
                          <input
                            className="w-full bg-input border border-main rounded-lg px-3 py-2 text-xs outline-none focus:border-blue-500 placeholder:text-muted/40"
                            placeholder="Search members..."
                            autoFocus
                            value={memberSearch}
                            onChange={e => setMemberSearch(e.target.value)}
                          />
                        </div>
                        {loadingMembers ? (
                          <div className="px-4 py-3 flex items-center justify-center"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /></div>
                        ) : memberResults.length === 0 ? (
                          <div className="px-4 py-3 text-xs text-muted text-center">No members found</div>
                        ) : (
                          memberResults.map((m: any) => {
                            const isAssigned = (ticket.assignedUsers || []).some((u: any) => (u._id || u) === m._id);
                            return (
                              <button
                                key={m._id}
                                onClick={() => isAssigned ? handleRemoveAssign(m._id) : handleAssignUser(m._id)}
                                className="w-full px-4 py-2.5 text-left hover:bg-input flex items-center gap-3 transition-colors"
                              >
                                <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black text-white", isAssigned ? "bg-blue-600" : "bg-slate-400")}>
                                  {(m.firstName || m.email)?.[0]?.toUpperCase()}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <span className="text-xs font-bold text-main block truncate">{m.firstName} {m.lastName}</span>
                                  <span className="text-[10px] text-muted truncate block">{m.email}</span>
                                </div>
                                {isAssigned && <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                 </div>
              </div>
            </div>
          </div>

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

             <div className="space-y-4">
                {(ticket.comments || []).slice().reverse().map((c: any, i) => (
                   <div key={i} className="bg-input/10 border border-main p-5 rounded-[2rem] space-y-3 relative group overflow-hidden transition-all hover:bg-input/20">
                      <div className="flex items-center justify-between">
                         <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-xs font-black text-white shadow-lg">
                               {(c as any).user?.firstName?.[0] || 'A'}
                            </div>
                            <div>
                               <p className="text-xs font-black text-main uppercase tracking-tight">{(c as any).user?.firstName} {(c as any).user?.lastName}</p>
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
        </div>
      </div>
      <ShareTicketModal
        ticket={ticket}
        isOpen={showShare}
        onClose={() => setShowShare(false)}
      />
    </div>
  );
};
