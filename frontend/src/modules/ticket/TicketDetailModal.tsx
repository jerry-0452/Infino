import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { 
  Activity, Clock, CheckCircle2, X, Loader2, Calendar, AlertCircle,
  FileText, Download, Paperclip, ExternalLink, Eye, Upload, Trash2
} from 'lucide-react';
import { differenceInDays, isPast, isToday, format } from 'date-fns';
import { ShareTicketModal } from './ShareTicketModal';
import { ReopenModal } from './ReopenModal';
import { ActivityLogSection } from './ActivityLogSection';
import { ChecklistSection } from './ChecklistSection';
import { CommentSection } from './CommentSection';
import { TicketHeaderSection } from './TicketHeaderSection';
import { TicketMetadataSection } from './TicketMetadataSection';
import { RichTextEditor } from '../../components/common/RichTextEditor';
import { useSprintStore } from '../../store/sprintStore';
import { useAuthStore } from '../../store/authStore';
import { useMetadataStore } from '../../store/metadataStore';
import { useTicketStore } from '../../store/ticketStore';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { 
  updateTicket as apiUpdateTicket, 
  deleteTicket as apiDeleteTicket,
  uploadAttachments,
  addChecklistItem,
  updateChecklistItem,
  toggleChecklistItem,
  deleteChecklistItem,
  reorderChecklist,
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

const appendChecklistSubpoint = (value: string) => {
  const lines = value.split('\n');
  const existingSubpoints = lines.slice(1).filter((line) => line.trim().length > 0).length;
  const nextLabel = String.fromCharCode(97 + existingSubpoints);
  return `${value}\n   ${nextLabel}. `;
};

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
  const [pdfViewerUrl, setPdfViewerUrl] = useState<string | null>(null);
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

  // RBAC permissions
  const { currentOrg } = useAuthStore();
  const currentUserRole = useMemo(() => {
    if (!user || !currentOrg) return 'VIEWER';
    const orgId = typeof currentOrg === 'string' ? currentOrg : currentOrg?._id;
    const membership = user.memberships?.find((m: any) => m.organizationId === orgId);
    return membership?.role || 'VIEWER';
  }, [user, currentOrg]);

  const isAdmin = currentUserRole === 'ADMIN';
  const isMember = currentUserRole === 'MEMBER';
  const canModify = isAdmin || isMember;

  // Edit-mode attachment state
  const [editAttachedFiles, setEditAttachedFiles] = useState<File[]>([]);
  const [_uploadingAttachments, setUploadingAttachments] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // Helper to get full attachment URL
  const getAttachmentUrl = (fileUrl: string): string => {
    if (!fileUrl) return '';
    if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://')) {
      return fileUrl;
    }
    const baseUrl = import.meta.env.VITE_API_URL || '';
    const cleanBase = baseUrl.replace(/\/$/, '');
    const cleanPath = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
    return `${cleanBase}${cleanPath}`;
  };

  const handleDownloadAttachment = async (url: string, filename: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Download failed", error);
      window.open(url, '_blank');
    }
  };

  // Convert old markdown-like description to HTML for backward compatibility
  const convertLegacyToHtml = (text: string): string => {
    if (!text) return '';
    // If already HTML (starts with < tag), return as-is
    if (text.trim().startsWith('<')) return text;
    
    return text.split('\n').map(line => {
      let processed = line;
      // Headings
      if (processed.trim().startsWith('## ')) {
        processed = `<h2>${processed.replace(/^## /, '')}</h2>`;
        return processed;
      }
      if (processed.trim().startsWith('# ')) {
        processed = `<h1>${processed.replace(/^# /, '')}</h1>`;
        return processed;
      }
      // Bold **text**
      processed = processed.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      // Highlight ==text==
      processed = processed.replace(/==(.+?)==/g, '<mark class="bg-yellow-300/50 dark:bg-yellow-500/30 px-0.5 rounded">$1</mark>');
      // Underline __text__
      processed = processed.replace(/__(.+?)__/g, '<u>$1</u>');
      // Color {#hex:text}
      processed = processed.replace(/\{(#[a-fA-F0-9]{6}):(.+?)\}/g, '<span style="color: $1">$2</span>');
      return `<p>${processed}</p>`;
    }).join('');
  };

  // Render description: supports HTML from rich editor and legacy markdown-like syntax
  const renderFormattedDescription = (text: string) => {
    if (!text) return null;
    const html = text.trim().startsWith('<') ? text : convertLegacyToHtml(text);
    return (
      <div 
        className="prose prose-sm dark:prose-invert max-w-none [&_h1]:text-lg [&_h1]:font-black [&_h1]:text-main [&_h2]:text-base [&_h2]:font-black [&_h2]:text-main [&_mark]:bg-yellow-300/50 [&_mark]:dark:bg-yellow-500/30 [&_mark]:px-0.5 [&_mark]:rounded [&_strong]:font-black [&_u]:decoration-2"
        dangerouslySetInnerHTML={{ __html: html }} 
      />
    );
  };

  const handleEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      const currentCount = (ticket?.attachedFiles?.length || 0) + editAttachedFiles.length;
      if (currentCount + newFiles.length > 10) {
        return;
      }
      setEditAttachedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const handleRemoveAttachment = async (fileUrl: string) => {
    if (!ticket) return;
    try {
      const updatedFiles = (ticket.attachedFiles || []).filter(f => f !== fileUrl);
      const res = await apiUpdateTicket(ticket._id, { attachedFiles: updatedFiles });
      if (res.success) {
        setTicket(res.data);
        onUpdate?.(res.data);
        useTicketStore.getState().updateTicketLocal(ticket._id, res.data);
      }
    } catch (err) {
      console.error("Remove attachment failed", err);
    }
  };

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
          setMemberResults(projectRes.data.members?.map((m: any) => m.userId).filter(Boolean) || []);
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
    if (ticketId) {
      fetchTicketData(ticketId);
    } else {
      setFullscreenImage(null);
      setPdfViewerUrl(null);
      setIsEditing(false);
      setEditAttachedFiles([]);
    }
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

      // Upload new attachments if any
      let newFileUrls: string[] = [];
      if (editAttachedFiles.length > 0) {
        setUploadingAttachments(true);
        const formData = new FormData();
        editAttachedFiles.forEach(f => formData.append('attachments', f));
        const uploadRes: any = await uploadAttachments(formData);
        if (uploadRes.success) {
          newFileUrls = uploadRes.data;
        }
        setUploadingAttachments(false);
      }

      const updatedAttachedFiles = [...(ticket.attachedFiles || []), ...newFileUrls];

      const res = await apiUpdateTicket(ticket._id, { 
        title: editedTitle, 
        description: editedDesc,
        attachedFiles: updatedAttachedFiles,
      });
      if (res.success) {
        setTicket(res.data);
        onUpdate?.(res.data);
        useTicketStore.getState().updateTicketLocal(ticket._id, res.data);
        setIsEditing(false);
        setEditAttachedFiles([]);
        const actRes = await getTicketActivity(ticket._id);
        if (actRes.success) setActivities(actRes.data);
      }
    } catch (err) {
      console.error("Save edit fail", err);
    } finally {
      setSaving(false);
      setUploadingAttachments(false);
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

  const handleReorderChecklist = async (orderedIds: string[]) => {
    if (!ticket) return;
    // Optimistic reorder
    const reordered = orderedIds.map((id, idx) => {
      const item = ticket.checklist.find((c: any) => c._id === id);
      return item ? { ...item, order: idx } : null;
    }).filter((x): x is NonNullable<typeof x> => x !== null);
    setTicket(curr => curr ? { ...curr, checklist: reordered as any } : null);
    try {
      const res = await reorderChecklist(ticket._id, orderedIds);
      if (res.success) {
        setTicket(curr => curr ? { ...curr, checklist: res.data } : null);
      }
    } catch (err) {
      console.error("Reorder checklist failed", err);
      // Revert on failure
      setTicket(curr => curr ? { ...curr, checklist: ticket.checklist } : null);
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
        <div className="fixed inset-0 z-[300] bg-slate-950/95 flex flex-col">
          <div className="flex items-center justify-between p-4 bg-slate-900 border-b border-white/10">
            <div className="flex items-center gap-3">
              <Eye className="w-5 h-5 text-blue-400" />
              <span className="text-white font-bold text-sm truncate max-w-[300px]">{fullscreenImage.split('/').pop() || 'Image Preview'}</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={getAttachmentUrl(fullscreenImage)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-colors"
              >
                <ExternalLink className="w-4 h-4" /> Open in New Tab
              </a>
              <button
                type="button"
                onClick={() => fullscreenImage && handleDownloadAttachment(getAttachmentUrl(fullscreenImage), fullscreenImage.split('/').pop() || 'image')}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold transition-colors"
              >
                <Download className="w-4 h-4" /> Download
              </button>
              <button onClick={() => setFullscreenImage(null)} className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-xl flex items-center justify-center text-white transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center p-6 overflow-auto">
            <img src={getAttachmentUrl(fullscreenImage)} alt="Fullscreen" className="max-w-full max-h-full object-contain rounded-lg shadow-2xl" />
          </div>
        </div>
      )}

      {/* PDF Viewer Modal */}
      {pdfViewerUrl && (
        <div className="fixed inset-0 z-[300] bg-slate-950/95 flex flex-col">
          <div className="flex items-center justify-between p-4 bg-slate-900 border-b border-white/10">
            <div className="flex items-center gap-3">
              <FileText className="w-6 h-6 text-red-500" />
              <span className="text-white font-bold">PDF Viewer</span>
            </div>
            <div className="flex items-center gap-2">
              <a 
                href={getAttachmentUrl(pdfViewerUrl)} 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-colors"
              >
                <ExternalLink className="w-4 h-4" /> Open in New Tab
              </a>
              <button 
                type="button"
                onClick={() => pdfViewerUrl && handleDownloadAttachment(getAttachmentUrl(pdfViewerUrl), pdfViewerUrl.split('/').pop() || 'document.pdf')}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold transition-colors"
              >
                <Download className="w-4 h-4" /> Download
              </button>
              <button 
                onClick={() => setPdfViewerUrl(null)} 
                className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-xl flex items-center justify-center text-white transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div className="flex-1 p-4">
            <iframe 
              src={getAttachmentUrl(pdfViewerUrl)} 
              className="w-full h-full rounded-xl border border-white/10 bg-white"
              title="PDF Viewer"
            />
          </div>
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
          canModify={canModify}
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
                  <span className="text-[9px] font-black text-white uppercase tracking-widest">OVERDUE</span>
                </div>
              ) : isDone ? (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 border border-emerald-700 rounded-full shadow-lg shadow-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3 text-white" />
                  <span className="text-[9px] font-black text-white uppercase tracking-widest">Completed</span>
                </div>
              ) : isDueSoon ? (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500 border border-amber-600 rounded-full shadow-lg shadow-amber-500/20">
                  <Clock className="w-3 h-3 text-white animate-pulse" />
                  <span className="text-[9px] font-black text-white uppercase tracking-widest">SOON (URGENT)</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 border border-blue-700 rounded-full shadow-lg shadow-blue-500/20">
                  <Activity className="w-3 h-3 text-white animate-pulse" />
                  <span className="text-[9px] font-black text-white uppercase tracking-widest">In Progress</span>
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
                <div className="space-y-4">
                  <RichTextEditor
                    content={convertLegacyToHtml(editedDesc)}
                    onChange={(html) => setEditedDesc(html)}
                    placeholder="Describe the ticket details..."
                  />

                  {/* Attachment Upload in Edit Mode */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Paperclip className="w-4 h-4 text-purple-500" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-muted/50">
                        Add Attachments ({(ticket.attachedFiles?.length || 0) + editAttachedFiles.length}/10)
                      </span>
                    </div>
                    <div
                      className="border border-dashed border-main rounded-xl p-4 flex flex-col items-center justify-center gap-2 hover:bg-input/50 transition-colors relative cursor-pointer min-h-[80px]"
                      onClick={() => editFileInputRef.current?.click()}
                    >
                      <input
                        ref={editFileInputRef}
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/jpg,application/pdf"
                        onChange={handleEditFileChange}
                        disabled={(ticket.attachedFiles?.length || 0) + editAttachedFiles.length >= 10}
                        className="hidden"
                      />
                      <Upload className="w-5 h-5 text-muted" />
                      <p className="text-xs font-medium text-main text-center">Click to upload files</p>
                      <p className="text-[10px] text-muted text-center">PNG, JPG, JPEG, PDF — up to 10 files</p>
                    </div>

                    {/* Existing saved attachments */}
                    {ticket.attachedFiles && ticket.attachedFiles.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold text-muted mb-2">Current Attachments</p>
                        <div className="flex flex-wrap gap-2">
                          {ticket.attachedFiles.map((fileUrl, idx) => {
                            const isPdf = fileUrl.toLowerCase().endsWith('.pdf');
                            const isImage = /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(fileUrl);
                            const fName = fileUrl.split('/').pop() || `File ${idx + 1}`;
                            return (
                              <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-main group bg-input shrink-0">
                                {isPdf ? (
                                  <div className="w-full h-full flex items-center justify-center text-[9px] font-black tracking-widest uppercase text-red-500 bg-red-50 dark:bg-red-950/20">
                                    PDF
                                  </div>
                                ) : isImage ? (
                                  <img src={getAttachmentUrl(fileUrl)} alt={fName} className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-800">
                                    <FileText className="w-5 h-5 text-slate-400" />
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); handleRemoveAttachment(fileUrl); }}
                                  className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                                >
                                  <Trash2 className="w-4 h-4 text-white" />
                                </button>
                                <p className="absolute bottom-0 left-0 right-0 bg-black/60 text-[7px] text-white font-bold truncate px-1 py-0.5">{fName}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Preview new files to be uploaded */}
                    {editAttachedFiles.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold text-muted mb-2">New Attachments</p>
                        <div className="flex flex-wrap gap-2">
                          {editAttachedFiles.map((file, idx) => (
                            <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-main group bg-input shrink-0">
                              {file.type === 'application/pdf' ? (
                                <div className="w-full h-full flex items-center justify-center text-[9px] font-black tracking-widest uppercase text-red-500 bg-red-50 dark:bg-red-950/20">
                                  PDF
                                </div>
                              ) : (
                                <img src={URL.createObjectURL(file)} alt="preview" className="w-full h-full object-cover" />
                              )}
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setEditAttachedFiles(prev => prev.filter((_, i) => i !== idx)); }}
                                className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4 text-white" />
                              </button>
                              <p className="absolute bottom-0 left-0 right-0 bg-black/60 text-[7px] text-white font-bold truncate px-1 py-0.5">{file.name}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-sm font-medium text-main/80 leading-relaxed">
                  {ticket.description ? renderFormattedDescription(ticket.description) : 'No description provided.'}
                </div>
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
            appendChecklistSubpoint={appendChecklistSubpoint}
            onReorderChecklist={handleReorderChecklist}
            canModify={canModify}
          />

          {/* Attachments Section */}
          {ticket.attachedFiles && ticket.attachedFiles.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-input border border-main flex items-center justify-center">
                  <Paperclip className="w-4 h-4 text-purple-500" />
                </div>
                <h4 className="text-[10px] font-black uppercase tracking-widest text-muted/50">Attachments ({ticket.attachedFiles.length})</h4>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {ticket.attachedFiles.map((fileUrl, idx) => {
                  const isPdf = fileUrl.toLowerCase().endsWith('.pdf');
                  const isImage = /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(fileUrl);
                  const isVideo = /\.(mp4|webm|ogg|mov|avi)$/i.test(fileUrl);
                  const isAudio = /\.(mp3|wav|ogg|flac|aac)$/i.test(fileUrl);
                  const fileName = fileUrl.split('/').pop() || `File ${idx + 1}`;
                  
                  return (
                    <div 
                      key={idx} 
                      className="group relative bg-input/30 border border-main rounded-2xl overflow-hidden hover:border-blue-500/50 transition-all"
                    >
                      {/* Remove button — always visible on hover */}
                      <button
                        onClick={() => handleRemoveAttachment(fileUrl)}
                        className="absolute top-1.5 right-1.5 z-20 w-6 h-6 bg-red-600 hover:bg-red-700 rounded-lg flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-all shadow-lg"
                        title="Remove attachment"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>

                      {isPdf ? (
                        <div className="aspect-square flex flex-col items-center justify-center gap-2 p-4">
                          <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                            <FileText className="w-8 h-8 text-red-500" />
                          </div>
                          <p className="text-[10px] font-bold text-muted text-center truncate w-full px-2">{fileName}</p>
                          <div className="flex items-center gap-1 mt-1">
                            <button
                              onClick={() => setPdfViewerUrl(getAttachmentUrl(fileUrl))}
                              className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold transition-colors"
                            >
                              <Eye className="w-3 h-3" /> View
                            </button>
                            <a
                              href={getAttachmentUrl(fileUrl)}
                              download
                              className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold transition-colors"
                            >
                              <Download className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      ) : isImage ? (
                        <>
                          <div 
                            className="aspect-square cursor-pointer"
                            onClick={() => setFullscreenImage(getAttachmentUrl(fileUrl))}
                          >
                            <img 
                              src={getAttachmentUrl(fileUrl)} 
                              alt={fileName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 pointer-events-none">
                            <button
                              onClick={() => setFullscreenImage(getAttachmentUrl(fileUrl))}
                              className="p-2 bg-white/20 hover:bg-white/30 rounded-xl text-white transition-colors pointer-events-auto"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <a
                              href={getAttachmentUrl(fileUrl)}
                              download
                              className="p-2 bg-white/20 hover:bg-white/30 rounded-xl text-white transition-colors pointer-events-auto"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          </div>
                        </>
                      ) : isVideo ? (
                        <div className="aspect-square flex flex-col items-center justify-center gap-2 p-3">
                          <div className="w-full flex-1 rounded-xl overflow-hidden bg-black/80 border border-main flex items-center justify-center">
                            <video
                              src={getAttachmentUrl(fileUrl)}
                              className="w-full h-full object-contain"
                              controls
                              preload="metadata"
                            />
                          </div>
                          <p className="text-[10px] font-bold text-muted text-center truncate w-full px-2">{fileName}</p>
                          <div className="flex items-center gap-1">
                            <a
                              href={getAttachmentUrl(fileUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[9px] font-bold transition-colors"
                            >
                              <ExternalLink className="w-3 h-3" /> Open
                            </a>
                            <a
                              href={getAttachmentUrl(fileUrl)}
                              download
                              className="flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[9px] font-bold transition-colors"
                            >
                              <Download className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      ) : isAudio ? (
                        <div className="aspect-square flex flex-col items-center justify-center gap-3 p-4">
                          <div className="w-14 h-14 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                            <Activity className="w-7 h-7 text-violet-500" />
                          </div>
                          <p className="text-[10px] font-bold text-muted text-center truncate w-full px-2">{fileName}</p>
                          <audio src={getAttachmentUrl(fileUrl)} controls className="w-full h-8" preload="metadata" />
                          <a
                            href={getAttachmentUrl(fileUrl)}
                            download
                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold transition-colors"
                          >
                            <Download className="w-3 h-3" /> Download
                          </a>
                        </div>
                      ) : (
                        <div className="aspect-square flex flex-col items-center justify-center gap-2 p-4">
                          <div className="w-16 h-16 rounded-2xl bg-slate-500/10 border border-slate-500/20 flex items-center justify-center">
                            <FileText className="w-8 h-8 text-slate-500" />
                          </div>
                          <p className="text-[10px] font-bold text-muted text-center truncate w-full px-2">{fileName}</p>
                          <div className="flex items-center gap-1 mt-1">
                            <a
                              href={getAttachmentUrl(fileUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold transition-colors"
                            >
                              <Eye className="w-3 h-3" /> Preview
                            </a>
                            <a
                              href={getAttachmentUrl(fileUrl)}
                              download
                              className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold transition-colors"
                            >
                              <Download className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        ) : activeTab === 'TELEMETRY' ? (
        <div className="flex-1 overflow-y-auto custom-scrollbar p-10 space-y-8 text-main">
          <div className="space-y-6">
             <h3 className="text-sm font-black text-main uppercase tracking-widest flex items-center gap-2">
               <Calendar className="w-4 h-4 text-blue-500" /> Timeline Data
             </h3>
             
             {/* Core dates grid */}
             <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-input/20 border border-main rounded-2xl p-4">
                   <p className="text-[10px] font-black text-muted uppercase tracking-widest">Created On</p>
                   <p className="text-sm font-bold text-main mt-1">{format(new Date(ticket.createdAt), 'MMM d, yyyy')}</p>
                   <p className="text-[10px] text-muted mt-0.5">{format(new Date(ticket.createdAt), 'HH:mm:ss')}</p>
                </div>

                <div className={`border rounded-2xl p-4 ${
                  ticket.status === 'DONE' || ticket.closedAt
                    ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500/30'
                    : 'bg-blue-50 dark:bg-blue-950/20 border-blue-500/30'
                }`}>
                   <p className={`text-[10px] font-black uppercase tracking-widest ${
                     ticket.status === 'DONE' || ticket.closedAt ? 'text-emerald-600' : 'text-blue-600'
                   }`}>Current Status</p>
                   <p className={`text-sm font-bold mt-1 ${
                     ticket.status === 'DONE' || ticket.closedAt ? 'text-emerald-700' : 'text-blue-700'
                   }`}>{ticket.status || 'TO DO'}</p>
                </div>

                {ticket.dueDate && (
                   <div className={`border rounded-2xl p-4 ${
                     isPast(new Date(ticket.dueDate)) && !isToday(new Date(ticket.dueDate)) && ticket.status !== 'DONE'
                       ? 'bg-red-50 dark:bg-red-950/20 border-red-500/30'
                       : 'bg-input/20 border-main'
                   }`}>
                      <p className={`text-[10px] font-black uppercase tracking-widest ${
                        isPast(new Date(ticket.dueDate)) && !isToday(new Date(ticket.dueDate)) && ticket.status !== 'DONE' ? 'text-red-500' : 'text-muted'
                      }`}>Due Date</p>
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
                      <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Closed On</p>
                      <p className="text-sm font-bold text-emerald-700 mt-1">{format(new Date(ticket.closedAt), 'MMM d, yyyy')}</p>
                      <p className="text-[10px] text-emerald-600/60 mt-0.5">{format(new Date(ticket.closedAt), 'HH:mm:ss')}</p>
                   </div>
                )}

                {(ticket.reopenedCount || 0) > 0 && (
                   <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-500/30 rounded-2xl p-4">
                      <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Reopened</p>
                      <p className="text-sm font-bold text-amber-700 mt-1">{ticket.reopenedCount} time{(ticket.reopenedCount || 0) > 1 ? 's' : ''}</p>
                      {ticket.lastReopenedAt && (
                        <p className="text-[10px] text-amber-600/60 mt-0.5">Last: {format(new Date(ticket.lastReopenedAt), 'MMM d, HH:mm')}</p>
                      )}
                   </div>
                )}
             </div>

             {/* Visual Lifecycle Timeline from activities */}
             {activities.length > 0 && (() => {
               const lifecycleEvents = activities
                 .filter((a: any) => ['TICKET_CREATED', 'STATUS_UPDATED', 'TICKET_CLOSED', 'TICKET_REOPENED', 'TICKET_RESTORED', 'TICKET_DELETED'].includes(a.action))
                 .reverse();
               
               if (lifecycleEvents.length === 0) return null;

               return (
                 <div className="space-y-3 pt-4 border-t border-main">
                   <h4 className="text-[10px] font-black text-muted/60 uppercase tracking-widest flex items-center gap-2">
                     <Clock className="w-3.5 h-3.5 text-indigo-500" /> Lifecycle Journey
                   </h4>
                   <div className="relative pt-2">
                     <div className="absolute top-[13px] left-[45px] right-[45px] h-[2px] bg-main/30 z-0" />
                     <div className="flex items-start gap-0 overflow-x-auto custom-scrollbar pb-3">
                       {lifecycleEvents.map((event: any, idx: number) => {
                         const isLast = idx === lifecycleEvents.length - 1;
                         const colorMap: Record<string, string> = {
                           TICKET_CREATED: 'bg-emerald-500',
                           STATUS_UPDATED: 'bg-blue-500',
                           TICKET_CLOSED: 'bg-slate-500',
                           TICKET_REOPENED: 'bg-amber-500',
                           TICKET_RESTORED: 'bg-indigo-500',
                           TICKET_DELETED: 'bg-red-500',
                         };
                         const labelMap: Record<string, string> = {
                           TICKET_CREATED: 'Created',
                           STATUS_UPDATED: event.metadata?.to || 'Moved',
                           TICKET_CLOSED: 'Closed',
                           TICKET_REOPENED: 'Reopened',
                           TICKET_RESTORED: 'Restored',
                           TICKET_DELETED: 'Deleted',
                         };
                         const bgColor = colorMap[event.action] || 'bg-slate-400';
                         const label = labelMap[event.action] || event.action;

                         return (
                           <div key={event._id} className="flex flex-col items-center min-w-[90px] flex-shrink-0 relative z-10">
                             <div className={`w-3.5 h-3.5 rounded-full ${bgColor} border-[2px] border-card shadow-sm ${isLast ? 'ring-2 ring-offset-1 ring-offset-card ring-blue-400 animate-pulse' : ''}`} />
                             <div className="mt-2.5 text-center">
                               <p className="text-[10px] font-black text-main leading-tight">{label}</p>
                               {event.metadata?.from && event.action === 'STATUS_UPDATED' && (
                                 <p className="text-[8px] text-muted">from {event.metadata.from}</p>
                               )}
                               <p className="text-[9px] text-muted/50 mt-0.5">{format(new Date(event.createdAt), 'MMM d')}</p>
                               <p className="text-[8px] text-muted/30">{format(new Date(event.createdAt), 'HH:mm')}</p>
                             </div>
                           </div>
                         );
                       })}
                     </div>
                   </div>
                 </div>
               );
             })()}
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
              canModify={canModify}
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
        title="Delete Ticket?"
        message="This ticket will be permanently deleted. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
      />

      <ConfirmationModal
        isOpen={showNoSprintConfirm}
        onClose={() => setShowNoSprintConfirm(false)}
        onConfirm={() => setShowNoSprintConfirm(false)}
        title="No Active Sprint"
        message="No active sprint found. Please create and start a sprint in the Sprints module first."
        confirmText="Understood"
        type="warning"
      />
    </div>
  );
};
