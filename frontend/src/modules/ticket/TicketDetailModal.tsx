import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Activity, Clock, CheckCircle2, X, Loader2, Calendar, AlertCircle
} from 'lucide-react';
import { differenceInDays, isPast, isToday, format } from 'date-fns';
import { ShareTicketModal } from './ShareTicketModal';
import { ReopenModal } from './ReopenModal';
import { ActivityLogSection } from './ActivityLogSection';
import { ChecklistSection } from './ChecklistSection';
import { CommentSection } from './CommentSection';
import { TicketHeaderSection } from './TicketHeaderSection';
import { TicketMetadataSection } from './TicketMetadataSection';
import { useSprintStore } from '../../store/sprintStore';
import { useAuthStore } from '../../store/authStore';
import { useMetadataStore } from '../../store/metadataStore';
import { useTicketStore } from '../../store/ticketStore';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { 
  updateTicket as apiUpdateTicket, 
  deleteTicket as apiDeleteTicket,
  addChecklistItem,
  updateChecklistItem,
  toggleChecklistItem,
  deleteChecklistItem,
  addComment,
  deleteComment,
  reopenTicket,
  closeTicket,
  getTicketActivity,
  getTicketDetails
} from '../../services/ticket.service';
import { getProjectDetails } from '../../services/project.service';
import { 
  Server, Layout, Database, 
  Terminal, Shield, Brain 
} from 'lucide-react';
import type { Ticket } from '../../types';

const ICON_MAP: Record<string, any> = { Activity, Shield, Brain, Terminal, Server, Layout, Database };

interface TicketDetailModalProps {
  ticketId: string | null;
  initialTab?: 'DETAILS' | 'TELEMETRY' | 'COMMENTS';
  onClose: () => void;
  onUpdate?: (ticket: any) => void;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({ ticketId, initialTab, onClose, onUpdate }) => {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedDesc, setEditedDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Pickers State
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const [showPriorityPicker, setShowPriorityPicker] = useState(false);
  const [showScopePicker, setShowScopePicker] = useState(false);
  const [showAssignPicker, setShowAssignPicker] = useState(false);
  const [showSprintPicker, setShowSprintPicker] = useState(false);
  const [showNoSprintConfirm, setShowNoSprintConfirm] = useState(false);

  // Metadata creation
  const [isAddingPriority, setIsAddingPriority] = useState(false);
  const [newPriorityName, setNewPriorityName] = useState('');
  const [isAddingScope, setIsAddingScope] = useState(false);
  const [newScopeName, setNewScopeName] = useState('');

  // Checklist State
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [editingChecklistItem, setEditingChecklistItem] = useState<string | null>(null);
  const [editChecklistValue, setEditChecklistValue] = useState('');

  // Comment State
  const [newCommentText, setNewCommentText] = useState('');
  const [isAddingComment, setIsAddingComment] = useState(false);

  // Activity State
  const [activities, setActivities] = useState<any[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);

  // Member State
  const [memberResults, setMemberResults] = useState<any[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [activeTab, setActiveTab] = useState<'DETAILS' | 'TELEMETRY' | 'COMMENTS'>(initialTab || 'DETAILS');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const { user } = useAuthStore();
  const { priorities, scopes, statuses } = useMetadataStore();
  const { sprints } = useSprintStore();
  const modalRef = useRef<HTMLDivElement>(null);
  const [boardColumns, setBoardColumns] = useState<any[]>([]);

  const fetchTicketData = useCallback(async (id: string) => {
    try {
      setLoading(true);
      const res = await getTicketDetails(id);
      if (res.success) {
        const data = res.data;
        setTicket(data);
        setEditedTitle(data.title);
        setEditedDesc(data.description || '');
        
        // Fetch Activity
        setLoadingActivity(true);
        const actRes = await getTicketActivity(id);
        if (actRes.success) setActivities(actRes.data);
        setLoadingActivity(false);

        // Fetch Members
        setLoadingMembers(true);
        const projectRes = await getProjectDetails(data.projectId);
        if (projectRes.success) {
          setMemberResults(projectRes.data.members?.map((m: any) => m.userId) || []);
        }
        setLoadingMembers(false);
        
        // Fetch board columns for status dropdown
        if (data.projectId && data.boardId) {
          try {
            const colRes: any = await import('../../services/api').then(m => m.default.get(`/columns/${data.projectId}`, { params: { boardId: data.boardId } }));
            if (colRes.success) {
              setBoardColumns(colRes.data);
            }
          } catch (e) {
            console.error('Failed to fetch columns', e);
          }
        }
      }
    } catch (err) {
      console.error("Fetch ticket fail", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ticketId) fetchTicketData(ticketId);
  }, [ticketId, fetchTicketData]);

  const handleQuickUpdate = async (update: any) => {
    if (!ticket) return;
    try {
      const res = await apiUpdateTicket(ticket._id, update);
      if (res.success) {
        setTicket(res.data);
        onUpdate?.(res.data);
        // Update local store immediately for real-time UI update
        useTicketStore.getState().updateTicketLocal(ticket._id, res.data);
        
        const actRes = await getTicketActivity(ticket._id);
        if (actRes.success) setActivities(actRes.data);
      }
    } catch (err) {
      console.error("Quick update failed", err);
    }
  };

  const handleSaveEdit = async () => {
    if (!ticket) return;
    try {
      setSaving(true);
      const res = await apiUpdateTicket(ticket._id, { title: editedTitle, description: editedDesc });
      if (res.success) {
        setTicket(res.data);
        onUpdate?.(res.data);
        useTicketStore.getState().updateTicketLocal(ticket._id, res.data);
        setIsEditing(false);
        const actRes = await getTicketActivity(ticket._id);
        if (actRes.success) setActivities(actRes.data);
      }
    } catch (err) {
      console.error("Save edit fail", err);
    } finally {
      setSaving(false);
    }
  };

  const handleNoSprintFound = () => {
    setShowNoSprintConfirm(true);
  };

  const handleDeleteClick = () => {
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    if (!ticket) return;
    setIsDeleting(true);
    try {
      const res = await apiDeleteTicket(ticket._id);
      if (res.success) {
        // Update local state immediately so UI reflects the change
        useTicketStore.getState().deleteTicketAction(ticket._id);
        onClose();
        setShowDeleteConfirm(false);
      }
    } catch (err) {
      console.error("Delete failed", err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAssignUser = async (userId: string) => {
    if (!ticket) return;
    const currentIds = (ticket.assignedUsers || []).map(u => u._id);
    if (!currentIds.includes(userId)) {
      const list = [...currentIds, userId];
      await handleQuickUpdate({ assignedUsers: list });
    }
    setShowAssignPicker(false);
  };

  const handleRemoveAssign = async (userId: string) => {
    if (!ticket) return;
    const list = (ticket.assignedUsers || []).filter(u => u._id !== userId).map(u => u._id);
    await handleQuickUpdate({ assignedUsers: list });
  };

  const handleAddChecklistItem = async (e?: any) => {
    if (!ticket || !newChecklistItem.trim()) return;
    e?.preventDefault();
    try {
      const res = await addChecklistItem(ticket._id, newChecklistItem);
      if (res.success) {
        setTicket(curr => curr ? { ...curr, checklist: res.data } : null);
        setNewChecklistItem('');
        setIsAddingItem(false);
      }
    } catch (err) {
      console.error("Checklist add failed", err);
    }
  };

  const handleToggleChecklist = async (itemId: string) => {
    if (!ticket) return;
    try {
      const res = await toggleChecklistItem(ticket._id, itemId);
      if (res.success) {
        setTicket(curr => curr ? { ...curr, checklist: res.data } : null);
      }
    } catch (err) {
      console.error("Toggle checklist failed", err);
    }
  };

  const handleRenameChecklistItem = async (itemId: string) => {
    if (!ticket) return;
    try {
      const res = await updateChecklistItem(ticket._id, itemId, { title: editChecklistValue });
      if (res.success) {
        setTicket(curr => curr ? { ...curr, checklist: res.data } : null);
        setEditingChecklistItem(null);
      }
    } catch (err) {
      console.error("Rename checklist failed", err);
    }
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    if (!ticket) return;
    try {
      const res = await deleteChecklistItem(ticket._id, itemId);
      if (res.success) {
        setTicket(curr => curr ? { ...curr, checklist: res.data } : null);
      }
    } catch (err) {
      console.error("Delete checklist item failed", err);
    }
  };

  const handleAssignChecklistItem = async (itemId: string, assignedUsers: string[]) => {
    if (!ticket) return;
    try {
      const res = await updateChecklistItem(ticket._id, itemId, { assignedUsers });
      if (res.success) {
        setTicket(curr => curr ? { ...curr, checklist: res.data } : null);
        onUpdate?.({ ...ticket, checklist: res.data });
      }
    } catch (err) {
      console.error("Assign checklist item failed", err);
    }
  };

  const handleAddComment = async (e: React.FormEvent, mentions?: string[]) => {
    e.preventDefault();
    if (!ticket || !newCommentText.trim()) return;
    try {
      setIsAddingComment(true);
      const res = await addComment(ticket._id, newCommentText, mentions);
      if (res.success) {
        setTicket(curr => curr ? { ...curr, comments: res.data } : null);
        onUpdate?.({ ...ticket, comments: res.data });
        setNewCommentText('');
      }
    } catch (err) {
      console.error("Comment fail", err);
    } finally {
      setIsAddingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!ticket) return;
    try {
      const res = await deleteComment(ticket._id, commentId);
      if (res.success) {
        setTicket(curr => curr ? { ...curr, comments: res.data } : null);
        onUpdate?.({ ...ticket, comments: res.data });
      }
    } catch (err) {
      console.error("Delete comment fail", err);
    }
  };

  const handleCloseTicket = async () => {
    if (!ticket) return;
    try {
      const res = await closeTicket(ticket._id);
      if (res.success) {
        setTicket(res.data);
        onUpdate?.(res.data);
        const actRes = await getTicketActivity(ticket._id);
        if (actRes.success) setActivities(actRes.data);
      }
    } catch (err) {
      console.error("Close ticket fail", err);
    }
  };

  const [reopenSummary, setReopenSummary] = useState('');
  const [reopenReason, setReopenReason] = useState('CODE_DEFECT');
  const [reopenType, setReopenType] = useState<'BUG' | 'ISSUE' | 'IMPROVEMENT'>('ISSUE');

  const handleReopenTicket = async () => {
    if (!ticket) return;
    try {
      setSaving(true);
      const res = await reopenTicket(ticket._id, { reason: reopenReason, summary: reopenSummary, ticketType: reopenType });
      if (res.success) {
        setTicket(res.data);
        onUpdate?.(res.data);
        setShowReopenModal(false);
        setReopenSummary('');
        const actRes = await getTicketActivity(ticket._id);
        if (actRes.success) setActivities(actRes.data);
      }
    } catch (err) {
      console.error("Reopen fail", err);
    } finally {
      setSaving(false);
    }
  };

  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (fullscreenImage || showShare || showReopenModal || showDeleteConfirm || showNoSprintConfirm) return;
    
    const target = e.target as HTMLElement;
    
    // Don't close pickers if clicking on a trigger or inside a dropdown
    const isPickerTrigger = target.closest('[data-picker-trigger]');
    const isPickerDropdown = target.closest('[data-picker-dropdown]');
    
    if (isPickerTrigger || isPickerDropdown) {
      // Don't close anything - let the onClick handler manage the state
      return;
    }
    
    // Close all pickers when clicking outside
    setShowStatusPicker(false);
    setShowPriorityPicker(false);
    setShowScopePicker(false);
    setShowAssignPicker(false);
    setShowSprintPicker(false);

    if (modalRef.current && !modalRef.current.contains(target)) {
       onClose();
    }
  }, [onClose, fullscreenImage, showShare, showReopenModal, showDeleteConfirm, showNoSprintConfirm]);

  useEffect(() => {
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [handleClickOutside]);

  if (!ticketId) return null;

  if (loading && !ticket) {
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-end overflow-hidden">
        <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative w-full max-w-5xl h-screen bg-card border-l border-main flex items-center justify-center">
           <Loader2 className="w-12 h-12 animate-spin text-blue-600" />
        </div>
      </div>
    );
  }

  if (!ticket) return null;

  const progress = ticket.checklist && ticket.checklist.length > 0
    ? Math.round((ticket.checklist.filter(i => i.isDone).length / ticket.checklist.length) * 100)
    : 0;
  
  const dueDate = ticket.dueDate ? new Date(ticket.dueDate) : null;
  const expectedDate = ticket.expectedDate ? new Date(ticket.expectedDate) : null;
  
  const isOverdue = ((dueDate && isPast(dueDate) && !isToday(dueDate)) || (expectedDate && isPast(expectedDate) && !isToday(expectedDate))) && ticket.status !== 'DONE';
  const isDueSoon = ((dueDate && differenceInDays(dueDate, new Date()) <= 1) || (expectedDate && differenceInDays(expectedDate, new Date()) <= 1)) && !isOverdue && ticket.status !== 'DONE';
  const isDone = ticket.status === 'DONE';

  const prioTheme = priorities.find(p => p.name === ticket.priority) || { bg: 'bg-card text-main border-main', label: ticket.priority, dot: 'bg-slate-300' };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-end overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      
      {fullscreenImage && (
        <div className="fixed inset-0 z-[300] bg-slate-950/95 flex items-center justify-center p-10">
          <button onClick={() => setFullscreenImage(null)} className="absolute top-10 right-10 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-2xl flex items-center justify-center text-white transition-all">
            <X className="w-6 h-6" />
          </button>
          <img src={fullscreenImage} alt="Fullscreen" className="max-w-full max-h-full object-contain shadow-2xl" />
        </div>
      )}

      <div ref={modalRef} className="relative w-full max-w-5xl h-screen bg-card border-l border-main shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-500">
        
        <TicketHeaderSection 
          ticket={ticket} prioTheme={prioTheme}
          showAssignPicker={showAssignPicker} setShowAssignPicker={setShowAssignPicker}
          memberSearch={''} setMemberSearch={() => {}}
          loadingMembers={loadingMembers} memberResults={memberResults}
          handleAssignUser={handleAssignUser} handleRemoveAssign={handleRemoveAssign}
          setShowShare={setShowShare} setShowReopenModal={setShowReopenModal}
          handleCloseTicket={handleCloseTicket}
          isEditing={isEditing} setIsEditing={setIsEditing}
          handleSaveEdit={handleSaveEdit} handleDelete={handleDeleteClick}
          saving={saving}
        />

        <div className="flex border-b border-main bg-input/20 px-10 shrink-0">
          <button 
             onClick={() => setActiveTab('DETAILS')}
             className={`px-6 py-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all ${activeTab === 'DETAILS' ? 'border-blue-500 text-blue-500' : 'border-transparent text-muted hover:text-main'}`}
          >
            Ticket Details
          </button>
          <button 
             onClick={() => setActiveTab('TELEMETRY')}
             className={`px-6 py-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all ${activeTab === 'TELEMETRY' ? 'border-blue-500 text-blue-500' : 'border-transparent text-muted hover:text-main'}`}
          >
            Activity Logs
          </button>
          <button 
             onClick={() => setActiveTab('COMMENTS')}
             className={`px-6 py-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all ${activeTab === 'COMMENTS' ? 'border-blue-500 text-blue-500' : 'border-transparent text-muted hover:text-main'}`}
          >
            Comments {(ticket.comments?.length || 0) > 0 && <span className="ml-1 px-1.5 py-0.5 bg-blue-500/20 text-blue-500 rounded text-[9px]">{ticket.comments?.length}</span>}
          </button>
        </div>

        {activeTab === 'DETAILS' ? (
        <div className="flex-1 overflow-y-auto custom-scrollbar p-10 space-y-8 text-main">
          
          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-2">
               {isOverdue ? (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-red-600 border border-red-700 rounded-full shadow-lg shadow-red-500/20">
                  <Activity className="w-3 h-3 text-white animate-pulse" />
                  <span className="text-[9px] font-black text-white uppercase tracking-widest">DUE (MISSION DELAYED)</span>
                </div>
              ) : isDone ? (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 border border-emerald-700 rounded-full shadow-lg shadow-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3 text-white" />
                  <span className="text-[9px] font-black text-white uppercase tracking-widest">Mission Completed</span>
                </div>
              ) : isDueSoon ? (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500 border border-amber-600 rounded-full shadow-lg shadow-amber-500/20">
                  <Clock className="w-3 h-3 text-white animate-pulse" />
                  <span className="text-[9px] font-black text-white uppercase tracking-widest">SOON (URGENT)</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 border border-blue-700 rounded-full shadow-lg shadow-blue-500/20">
                  <Activity className="w-3 h-3 text-white animate-pulse" />
                  <span className="text-[9px] font-black text-white uppercase tracking-widest">Live Mission</span>
                </div>
              )}
            </div>

            {isEditing ? (
              <input
                className="w-full text-4xl font-black bg-transparent border-none outline-none text-main placeholder:text-muted/20 tracking-tight"
                value={editedTitle}
                onChange={e => setEditedTitle(e.target.value)}
                autoFocus
              />
            ) : (
              <h2 className="text-4xl font-black text-main tracking-tight uppercase leading-none">{ticket.title}</h2>
            )}

            <div className="bg-input/10 border border-main rounded-3xl p-6">
              {isEditing ? (
                <textarea
                  className="w-full bg-transparent border-none outline-none text-sm font-medium text-main min-h-[120px] resize-none"
                  value={editedDesc}
                  onChange={e => setEditedDesc(e.target.value)}
                  placeholder="Describe the mission parameters..."
                />
              ) : (
                <p className="text-sm font-medium text-main/80 leading-relaxed whitespace-pre-wrap">
                  {ticket.description || 'No description provided for this mission block.'}
                </p>
              )}
            </div>
          </div>

          <TicketMetadataSection 
            ticket={ticket} columns={boardColumns.length > 0 ? boardColumns : statuses} priorities={priorities} scopes={scopes} allSprints={sprints}
            prioTheme={prioTheme} ICON_MAP={ICON_MAP}
            showStatusPicker={showStatusPicker} setShowStatusPicker={setShowStatusPicker}
            showPriorityPicker={showPriorityPicker} setShowPriorityPicker={setShowPriorityPicker}
            showScopePicker={showScopePicker} setShowScopePicker={setShowScopePicker}
            showSprintPicker={showSprintPicker} setShowSprintPicker={setShowSprintPicker}
            handleQuickUpdate={handleQuickUpdate}
            onNoActiveSprint={handleNoSprintFound}
            isAddingPriority={isAddingPriority} setIsAddingPriority={setIsAddingPriority}
            newPriorityName={newPriorityName} setNewPriorityName={setNewPriorityName}
            isAddingScope={isAddingScope} setIsAddingScope={setIsAddingScope}
            newScopeName={newScopeName} setNewScopeName={setNewScopeName}
            createMetadata={async (data) => useMetadataStore.getState().createMetadata(data)}
          />

          <ChecklistSection 
            ticket={ticket} 
            progress={progress}
            members={memberResults}
            editingChecklistItem={editingChecklistItem}
            setEditingChecklistItem={setEditingChecklistItem}
            editChecklistValue={editChecklistValue}
            setEditChecklistValue={setEditChecklistValue}
            isAddingItem={isAddingItem}
            setIsAddingItem={setIsAddingItem}
            newChecklistItem={newChecklistItem}
            setNewChecklistItem={setNewChecklistItem}
            handleToggleChecklist={handleToggleChecklist}
            handleRenameChecklistItem={handleRenameChecklistItem}
            handleDeleteChecklistItem={handleDeleteChecklistItem}
            handleAssignChecklistItem={handleAssignChecklistItem}
            handleAddChecklistItem={handleAddChecklistItem}
            appendChecklistSubpoint={(val) => val + " : "}
          />
        </div>
        ) : activeTab === 'TELEMETRY' ? (
        <div className="flex-1 overflow-y-auto custom-scrollbar p-10 space-y-8 text-main">
          <div className="space-y-6">
             <h3 className="text-sm font-black text-main uppercase tracking-widest flex items-center gap-2">
               <Calendar className="w-4 h-4 text-blue-500" /> Timeline Data
             </h3>
             <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-input/20 border border-main rounded-2xl p-4">
                   <p className="text-[10px] font-black text-muted uppercase tracking-widest">Created On</p>
                   <p className="text-sm font-bold text-main mt-1">{format(new Date(ticket.createdAt), 'MMM d, yyyy')}</p>
                </div>
                {ticket.dueDate && (
                   <div className="bg-input/20 border border-main rounded-2xl p-4">
                      <p className="text-[10px] font-black text-muted uppercase tracking-widest">Due Date</p>
                      <p className="text-sm font-bold text-main mt-1">{format(new Date(ticket.dueDate), 'MMM d, yyyy')}</p>
                   </div>
                )}
                {expectedDate && (
                   <div className={`border rounded-2xl p-4 ${isPast(expectedDate) && !isToday(expectedDate) && ticket.status !== 'DONE' ? 'bg-red-50 dark:bg-red-950/20 border-red-500/30' : 'bg-input/20 border-main'}`}>
                      <p className={`text-[10px] font-black uppercase tracking-widest ${isPast(expectedDate) && !isToday(expectedDate) && ticket.status !== 'DONE' ? 'text-red-500' : 'text-muted'}`}>Expected Date</p>
                      <div className="mt-1">
                         {isPast(expectedDate) && !isToday(expectedDate) && ticket.status !== 'DONE' 
                           ? (
                             <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-600 border border-red-700 rounded-lg shadow-lg shadow-red-500/20 mt-1">
                               <AlertCircle className="w-3 h-3 text-white animate-pulse" />
                               <span className="text-xs font-bold text-white uppercase tracking-widest">{format(expectedDate, 'MMM d, yyyy')}</span>
                             </div>
                           )
                           : (
                             <p className="text-sm font-bold text-main">
                               {`${format(new Date(ticket.createdAt || new Date()), 'MMM d')} - ${format(expectedDate, 'MMM d, yyyy')}`}
                             </p>
                           )
                         }
                      </div>
                   </div>
                )}
                {ticket.closedAt && (
                   <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-4">
                      <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Completed On</p>
                      <p className="text-sm font-bold text-emerald-700 mt-1">{format(new Date(ticket.closedAt), 'MMM d, yyyy')}</p>
                   </div>
                )}
             </div>
          </div>
          <ActivityLogSection activities={activities} loadingActivity={loadingActivity} />
        </div>
        ) : (
          <div className="flex-1 overflow-y-auto custom-scrollbar p-10 bg-card">
            <CommentSection 
              ticket={ticket} 
              user={user} 
              members={memberResults}
              newCommentText={newCommentText} 
              setNewCommentText={setNewCommentText}
              isAddingComment={isAddingComment}
              handleAddComment={handleAddComment}
              handleDeleteComment={handleDeleteComment}
            />
          </div>
        )}
      </div>

      <ShareTicketModal ticket={ticket} isOpen={showShare} onClose={() => setShowShare(false)} />
      <ReopenModal
        isOpen={showReopenModal} onClose={() => setShowReopenModal(false)}
        ticket={ticket} reopenSummary={reopenSummary} setReopenSummary={setReopenSummary}
        reopenReason={reopenReason} setReopenReason={setReopenReason}
        reopenType={reopenType} setReopenType={setReopenType}
        handleReopenTicket={handleReopenTicket} saving={saving}
      />

      <ConfirmationModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={confirmDelete}
        loading={isDeleting}
        title="Erase Ticket?"
        message="This ticket will be scrubbed from the active workspace. This action is definitive and cannot be reversed."
        confirmText="Erase Node"
        cancelText="Abort"
        type="danger"
      />

      <ConfirmationModal
        isOpen={showNoSprintConfirm}
        onClose={() => setShowNoSprintConfirm(false)}
        onConfirm={() => setShowNoSprintConfirm(false)}
        title="No Active Sprint"
        message="Launch sequence failed. No active mission found in the database. Please initialize a sprint in the Sprints module first."
        confirmText="Understood"
        type="warning"
      />
    </div>
  );
};
