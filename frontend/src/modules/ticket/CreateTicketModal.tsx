import { useState, useEffect, useRef } from 'react';
import { X, Plus, Loader2, AlertTriangle, Image as ImageIcon, Briefcase, Layout, Mic, MicOff, Sparkles, BrainCircuit, CheckSquare, Search } from 'lucide-react';
import { useTicketStore } from '../../store/ticketStore';
import { useProjectStore } from '../../store/projectStore';
import { useUIStore } from '../../store/uiStore';
import { createTicket as apiCreateTicket, uploadAttachments } from '../../services/ticket.service';
import api from '../../services/api';
import { createColumn as apiCreateColumn } from '../../services/project.service';
import { generateTicket as apiGenerateTicket } from '../../services/ai.service';
import { useMetadataStore } from '../../store/metadataStore';
import { RichTextEditor } from '../../components/common/RichTextEditor';
import { CustomDatePicker } from '../../components/ui/CustomCalendar';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  projectId?: string;
  boardId?: string;
  columnId?: string;
  initialStatus?: string;
}

// Unused ICON_MAP removed as it was not needed for scope selection dropdowns yet.

const TICKET_COLORS = ['#60a5fa', '#34d399', '#f59e0b', '#f472b6', '#a78bfa', '#f87171'];

const appendChecklistSubpoint = (value: string) => {
  const lines = value.split('\n');
  const existingSubpoints = lines.slice(1).filter((line) => line.trim().length > 0).length;
  const nextLabel = String.fromCharCode(97 + existingSubpoints);
  return `${value}\n   ${nextLabel}. `;
};

export const CreateTicketModal = ({ isOpen, onClose, projectId: initialProjectId, boardId: initialBoardId, columnId: initialColumnId, initialStatus }: Props) => {
  const { addTicket } = useTicketStore();
  const { projects, boards, activeBoard, columns, fetchProjects, fetchBoards, fetchColumns, addColumnLocal } = useProjectStore();
  const { priorities, scopes, fetchMetadata, createMetadata } = useMetadataStore();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId || '');
  const [selectedBoardId, setSelectedBoardId] = useState(initialBoardId || '');
  const [scope, setScope] = useState('');
  const [priority, setPriority] = useState('');
  const [ticketColor, setTicketColor] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [status, setStatus] = useState(initialStatus || 'TO DO');
  const [checklist, setChecklist] = useState<{ title: string; isDone: boolean }[]>([]);
  const [newCheckItem, setNewCheckItem] = useState('');
  const [newStatusName, setNewStatusName] = useState('');
  const [isAddingStatus, setIsAddingStatus] = useState(false);
  const [newPriorityName, setNewPriorityName] = useState('');
  const [isAddingPriority, setIsAddingPriority] = useState(false);
  const [newScopeName, setNewScopeName] = useState('');
  const [isAddingScope, setIsAddingScope] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [creating, setCreating] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState('');
  const [assignedUsers, setAssignedUsers] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberResults, setMemberResults] = useState<any[]>([]);
  const [showAssignPicker, setShowAssignPicker] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (projects.length === 0) fetchProjects();
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0]._id);
    }
    fetchMetadata();
  }, [projects, selectedProjectId, fetchMetadata, fetchProjects]);

  useEffect(() => {
    if (selectedProjectId) {
      fetchBoards(selectedProjectId);
    }
  }, [selectedProjectId, fetchBoards]);

  useEffect(() => {
    if (!selectedProjectId) return;
    const availableBoards = boards.filter((board) => board.projectId === selectedProjectId);
    if (availableBoards.length === 0) return;
    if (!selectedBoardId || !availableBoards.some((board) => board._id === selectedBoardId)) {
      const bId = initialBoardId && availableBoards.some((board) => board._id === initialBoardId) ? initialBoardId : availableBoards[0]._id;
      setSelectedBoardId(bId);
      fetchColumns(selectedProjectId, bId);
    } else {
      fetchColumns(selectedProjectId, selectedBoardId);
    }
  }, [boards, selectedProjectId, selectedBoardId, initialBoardId, fetchColumns]);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setDescription('');
      setPriority(priorities.find(p => p.name === 'MEDIUM')?.name || priorities[0]?.name || '');
      setTicketColor('');
      setScope(scopes.find(s => s.name === 'OTHER')?.name || scopes[0]?.name || '');
      setDueDate('');
      setExpectedDate('');
      setStatus(initialStatus || 'TO DO');
      setChecklist([]);
      setNewCheckItem('');
      setAttachedFiles([]);
      setError('');
      setIsAddingStatus(false);
      setIsAddingPriority(false);
      setIsAddingScope(false);
      setNewStatusName('');
      setNewPriorityName('');
      setNewScopeName('');
      if (initialProjectId) setSelectedProjectId(initialProjectId);
      if (initialBoardId) setSelectedBoardId(initialBoardId);
      else if (activeBoard?._id) setSelectedBoardId(activeBoard._id);
    }
  }, [isOpen, initialProjectId, initialBoardId, initialStatus, activeBoard, priorities, scopes]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (showAssignPicker && !target.closest('[data-assign-picker]')) {
        setShowAssignPicker(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showAssignPicker]);

  const handleAddCheckItem = () => {
    if (!newCheckItem.trim()) return;
    setChecklist(prev => [...prev, { title: newCheckItem.trim(), isDone: false }]);
    setNewCheckItem('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError('Title is required'); return; }
    if (!selectedProjectId) { setError('Please select a project'); return; }
    if (!selectedBoardId) { setError('Please select a board'); return; }
    
    setCreating(true);
    setError('');
    
    try {
      let uploadedFileUrls: string[] = [];
      if (attachedFiles.length > 0) {
        const formData = new FormData();
        attachedFiles.forEach(f => formData.append('attachments', f));
        const uploadRes: any = await uploadAttachments(formData);
        if (uploadRes.success) {
          uploadedFileUrls = uploadRes.data;
        }
      }

      // Find the column that matches the selected status to send columnId directly
      // Priority: User's selected status column > initialColumnId (from quick add button)
      const selectedColumn = columns.find(c => c.name === status || c.name.toUpperCase() === status.toUpperCase());
      
      const payload: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim(),
        priority,
        scope,
        projectId: selectedProjectId,
        boardId: selectedBoardId,
        columnId: selectedColumn?._id || initialColumnId || undefined,
        color: ticketColor,
        status: status || 'TO DO',
        attachedFiles: uploadedFileUrls,
        assignedUsers: assignedUsers,
      };
      
      if (dueDate) payload.dueDate = dueDate;
      if (expectedDate) payload.expectedDate = expectedDate;
      if (checklist.length > 0) {
        payload.checklist = checklist.map((c, i) => ({ title: c.title, isDone: false, order: i }));
      }

      const res: any = await apiCreateTicket(payload);
      if (res.success) {
        addTicket(res.data);
        onClose();
      } else {
        setError(res.message || 'Failed to create ticket');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setCreating(false);
    }
  };

  const toggleRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice recording not supported in this browser.');
      return;
    }

    if (isRecording) {
      setIsRecording(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsRecording(true);
    recognition.onend = () => setIsRecording(false);
    recognition.onerror = () => setIsRecording(false);
    
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setTitle(prev => prev ? `${prev} ${transcript}` : transcript);
    };

    recognition.start();
  };

  const handleHandleAIGenerate = async () => {
    if (!title.trim()) { setError('Please enter a prompt in title input first'); return; }
    setGeneratingAI(true);
    setError('');
    try {
      const res: any = await apiGenerateTicket({ title: title.trim(), model: 'auto' });
      if (res.success && res.data) {
        const aiData = res.data;
        if (aiData.description) setDescription(aiData.description);
        if (aiData.priority) setPriority(aiData.priority);
        if (aiData.checklist && Array.isArray(aiData.checklist)) {
          setChecklist(aiData.checklist.map((item: string) => ({ title: item, isDone: false })));
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate ticket details via AI');
    } finally {
      setGeneratingAI(false);
    }
  };

  const fetchMembers = async (search: string) => {
    setLoadingMembers(true);
    try {
      const res: any = await api.get(`/organizations/members?search=${search}`);
      if (res.success) setMemberResults(res.data || []);
    } catch {}
    finally { setLoadingMembers(false); }
  };

  useEffect(() => {
    if (showAssignPicker) fetchMembers(memberSearch);
  }, [showAssignPicker, memberSearch]);

  const handleAssignUser = (userId: string) => {
    if (assignedUsers.includes(userId)) return;
    setAssignedUsers(prev => [...prev, userId]);
  };

  const handleRemoveAssign = (userId: string) => {
    setAssignedUsers(prev => prev.filter(id => id !== userId));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      if (attachedFiles.length + newFiles.length > 10) {
        setError('Maximum 10 attachments are allowed.');
        return;
      }
      setAttachedFiles(prev => [...prev, ...newFiles]);
    }
  };

  if (!isOpen) return null;

  // Hierarchy Checks
  const hasProjects = projects.length > 0;
  const availableBoards = selectedProjectId ? boards.filter(b => b.projectId === selectedProjectId) : [];
  const hasBoards = availableBoards.length > 0;
  const hasColumns = columns.length > 0;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 md:p-10">
      <div className="absolute inset-0 bg-black/30 dark:bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      <div 
        ref={modalRef}
        className="bg-card w-full max-w-4xl max-h-[92vh] flex flex-col relative z-20 shadow-2xl rounded-3xl border border-main overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        
        {/* Progress Bar */}
        {creating && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#eaeff2] overflow-hidden z-50">
            <div className="h-full w-1/2 bg-gradient-to-r from-[#005bc4] to-[#4388fd] animate-pulse" />
          </div>
        )}

        {/* Header */}
        <div className="px-10 py-8 border-b border-main flex items-center justify-between bg-card shrink-0">
          <div>
            <h2 className="text-2xl font-black text-main flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-blue-600/10 flex items-center justify-center">
                <Plus className="w-6 h-6 text-blue-600" />
              </span>
              Create Ticket
            </h2>
            <p className="text-sm text-muted mt-1.5 font-medium px-1">Add a new task to your project and start collaborating.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-input/40 border border-main rounded-2xl px-2 py-1">
                <div className="flex -space-x-1.5 mr-2 pl-1">
                  {assignedUsers.slice(0, 3).map((uId, i) => {
                    const m = memberResults.find(r => r._id === uId);
                    return (
                      <div key={i} className="group relative w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 border-2 border-card flex items-center justify-center text-[10px] font-black text-white hover:z-10 transition-all overflow-hidden cursor-pointer shadow-sm">
                        {m?.avatarUrl ? (
                          <img src={m.avatarUrl} alt={m.firstName} className="w-full h-full object-cover" />
                        ) : (
                          (m?.firstName || m?.email)?.[0]?.toUpperCase() || '?'
                        )}
                        {m && (
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-900 text-white text-[9px] rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50">
                            {m.firstName} {m.lastName}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {assignedUsers.length > 3 && (
                    <div className="w-7 h-7 rounded-lg bg-slate-200 border border-card flex items-center justify-center text-[9px] font-black text-slate-600 shadow-sm">
                      +{assignedUsers.length - 3}
                    </div>
                  )}
                </div>
                
                <div className="relative">
                    <button 
                    type="button"
                    data-assign-picker="trigger"
                    onClick={() => setShowAssignPicker(!showAssignPicker)} 
                    className="w-8 h-8 rounded-xl border-2 border-dashed border-main bg-white/50 flex items-center justify-center text-blue-600 hover:text-white hover:border-blue-600 hover:bg-blue-600 transition-all active:scale-90 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  {showAssignPicker && (
                    <div data-assign-picker="dropdown" className="absolute top-full right-0 mt-3 w-72 bg-card border border-main rounded-2xl shadow-2xl z-[100] py-2 animate-in fade-in slide-in-from-top-2 overflow-hidden flex flex-col">
                      <div className="px-4 py-3 border-b border-main bg-input/10">
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted mb-2">Assign Team Members</p>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
                          <input
                            className="w-full bg-input border border-main rounded-xl pl-9 pr-3 py-2 text-xs outline-none focus:border-blue-500 placeholder:text-muted/40 font-semibold"
                            placeholder="Assign team..."
                            autoFocus
                            value={memberSearch}
                            onChange={e => setMemberSearch(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="max-h-60 overflow-y-auto custom-scrollbar py-1 text-main">
                        {loadingMembers ? (
                          <div className="px-4 py-6 flex items-center justify-center">
                            <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                          </div>
                        ) : memberResults.map((m: any) => {
                          const isAssigned = assignedUsers.includes(m._id);
                          return (
                            <button
                              key={m._id}
                              type="button"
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
            </div>

            <button 
              type="button"
              onClick={onClose} 
              className="w-10 h-10 flex items-center justify-center hover:bg-input rounded-xl text-muted transition-colors hover:text-main"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!hasProjects ? (
           <div className="p-12 flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/20 rounded-2xl flex items-center justify-center text-blue-600">
                 <Briefcase className="w-8 h-8"/>
              </div>
              <div>
                <h3 className="text-lg font-bold text-main">No Projects Found</h3>
                <p className="text-sm text-muted">You must create a project before adding tickets.</p>
              </div>
              <button 
                onClick={() => { onClose(); useUIStore.getState().setProjectModal(true); }}
                className="h-10 px-6 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all"
              >
                Create My First Project
              </button>
           </div>
        ) : !selectedProjectId ? (
           <div className="p-12 flex flex-col items-center text-center space-y-4">
              <p className="text-sm text-muted">Please select a project to continue.</p>
              <select 
                className="h-10 bg-input border border-main rounded-xl px-4 text-sm font-semibold text-main outline-none focus:border-blue-500"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
              >
                <option value="">Select Project</option>
                {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
           </div>
        ) : !hasBoards ? (
          <div className="p-12 flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-amber-50 dark:bg-amber-900/20 rounded-2xl flex items-center justify-center text-amber-600">
                 <Layout className="w-8 h-8"/>
              </div>
              <div>
                <h3 className="text-lg font-bold text-main">No Boards Found</h3>
                <p className="text-sm text-muted">A board is required to organize your tickets within this project.</p>
              </div>
              <button 
                onClick={async () => {
                   const name = prompt('Board Name (e.g. Engineering, Marketing)?');
                   if (name) {
                     const board = await useProjectStore.getState().createBoardRemote(selectedProjectId, { name });
                     if (board) setSelectedBoardId(board._id);
                   }
                }}
                className="h-10 px-6 bg-amber-600 text-white rounded-xl text-sm font-bold hover:bg-amber-700 transition-all"
              >
                Create Board
              </button>
           </div>
        ) : !selectedBoardId ? (
          <div className="p-12 flex flex-col items-center text-center space-y-4">
              <p className="text-sm text-muted">Please select a board to continue.</p>
              <select 
                className="h-10 bg-input border border-main rounded-xl px-4 text-sm font-semibold text-main outline-none focus:border-blue-500"
                value={selectedBoardId}
                onChange={(e) => setSelectedBoardId(e.target.value)}
              >
                <option value="" disabled>Select Board</option>
                {availableBoards.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>
           </div>
        ) : !hasColumns ? (
          <div className="p-12 flex flex-col items-center text-center space-y-6">
              <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl flex items-center justify-center text-emerald-600">
                 <Plus className="w-8 h-8"/>
              </div>
              <div>
                <h3 className="text-lg font-bold text-main">No Columns Found</h3>
                <p className="text-sm text-muted">You need at least one column (status) to add tickets.</p>
              </div>
              {isAddingStatus ? (
                <div className="flex flex-col gap-4 w-full max-w-sm">
                  <div className="flex items-center gap-3">
                    <input 
                      autoFocus
                      className="flex-1 h-10 bg-card border-2 border-blue-500 rounded-xl px-4 text-sm font-bold text-main outline-none placeholder:text-muted"
                      placeholder="Enter status name (e.g. Backlog, Testing)"
                      value={newStatusName}
                      onChange={e => setNewStatusName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && setIsAddingStatus(false)}
                    />
                    <button 
                      onClick={async () => {
                        if (newStatusName.trim()) {
                          try {
                            const res: any = await apiCreateColumn(selectedProjectId, { name: newStatusName.trim(), boardId: selectedBoardId, order: columns.length });
                            if (res.success) {
                              useProjectStore.getState().addColumnLocal(res.data);
                              setStatus(res.data.name);
                              setNewStatusName('');
                              setIsAddingStatus(false);
                            }
                          } catch {}
                        } else {
                          setIsAddingStatus(false);
                        }
                      }}
                      className="h-10 px-4 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all"
                    >
                      Add
                    </button>
                    <button onClick={() => setIsAddingStatus(false)} className="text-xs font-bold text-muted hover:text-main">Cancel</button>
                  </div>
                  <p className="text-[11px] text-muted font-medium">This will create a new workflow stage for your board.</p>
                </div>
              ) : (
                <button 
                  onClick={() => setIsAddingStatus(true)}
                  className="h-10 px-8 bg-blue-600 text-white rounded-2xl text-sm font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20 active:scale-[0.98]"
                >
                  Create Status Column
                </button>
              )}
           </div>
        ) : (
          <>
          <form id="create-ticket-form" onSubmit={handleCreate} className="flex-1 overflow-y-auto p-10 space-y-8 custom-scrollbar">
          
          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 rounded-xl text-sm font-medium flex items-center gap-3">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Title and AI Actions */}
          <div className="space-y-3">
             <div className="flex justify-between items-center px-1">
                <label className="text-sm font-bold text-main flex items-center gap-2">
                   {isRecording ? <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" /> : <div className="w-2 h-2 bg-blue-500 rounded-full" />}
                   Mission Title / AI Prompt *
                </label>
                <div className="flex items-center gap-2">
                   <button
                     type="button"
                     onClick={toggleRecording}
                     className={cn(
                       "h-8 px-3 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all active:scale-95 border border-main shadow-sm",
                       isRecording ? "bg-red-500 text-white border-red-500" : "bg-input text-muted hover:text-red-500 hover:border-red-500/30"
                     )}
                   >
                     {isRecording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                     {isRecording ? 'Stop' : 'Voice'}
                   </button>

                   <button
                     type="button"
                     onClick={handleHandleAIGenerate}
                     disabled={generatingAI || !title.trim()}
                     className="h-8 px-3 bg-blue-600/10 text-blue-600 hover:bg-blue-600 hover:text-white rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all active:scale-95 border border-blue-600/20 disabled:opacity-50"
                   >
                     {generatingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BrainCircuit className="w-3.5 h-3.5" />}
                     AI Brain
                   </button>
                </div>
             </div>
             <div className="relative group">
                <input 
                  autoFocus
                  className="w-full bg-input border-2 border-transparent group-focus-within:border-blue-500/50 bg-card rounded-[1.5rem] px-6 py-4 text-base font-bold text-main focus:outline-none shadow-sm transition-all placeholder:text-muted/40 placeholder:font-medium" 
                  placeholder="Describe your task or speak it out..." 
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                <div className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-2">
                   <Sparkles className="w-5 h-5 text-blue-500/20 group-focus-within:text-blue-500 transition-colors" />
                </div>
             </div>
             <p className="text-[10px] text-muted font-bold uppercase tracking-widest px-2 opacity-60">
                PRO TIP: Type "Create a bug for login page" and click <span className="text-blue-600">AI BRAIN</span>
             </p>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-main">Description</label>
            <RichTextEditor
              content={description}
              onChange={(html) => setDescription(html)}
              placeholder="Add details about this task..."
            />
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-sm font-bold text-main px-1">Project *</label>
              <select 
                className="w-full h-12 bg-input border border-main rounded-2xl px-4 text-sm font-semibold text-main outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all cursor-pointer shadow-sm"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                required
              >
                <option value="" disabled>Select project</option>
                {projects.map(p => (
                  <option key={p._id} value={p._id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold text-main px-1">Board *</label>
              <select
                className="w-full h-12 bg-input border border-main rounded-2xl px-4 text-sm font-semibold text-main outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all cursor-pointer shadow-sm"
                value={selectedBoardId}
                onChange={(e) => setSelectedBoardId(e.target.value)}
                required
              >
                <option value="" disabled>Select board</option>
                {boards
                  .filter((board) => !selectedProjectId || board.projectId === selectedProjectId)
                  .map((board) => (
                    <option key={board._id} value={board._id}>{board.name}</option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-2 flex flex-col">
              <label className="text-sm font-bold text-main flex justify-between px-1">
                Status
                <button 
                   type="button"
                   onClick={() => setIsAddingStatus(true)}
                   className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline flex items-center gap-1"
                >
                  <Plus className="w-2.5 h-2.5" /> New Status
                </button>
              </label>
              {isAddingStatus ? (
                <div className="flex gap-2">
                  <input 
                    autoFocus
                    placeholder="New status..." 
                    className="flex-1 h-12 bg-card border-2 border-blue-500 rounded-2xl px-4 text-sm font-bold text-main outline-none"
                    value={newStatusName}
                    onChange={e => setNewStatusName(e.target.value)}
                  />
                  <button 
                    type="button"
                    onClick={async () => {
                      if (newStatusName.trim() && selectedProjectId && selectedBoardId) {
                        try {
                          const res: any = await apiCreateColumn(selectedProjectId, { name: newStatusName.trim(), boardId: selectedBoardId, order: columns.length });
                          if (res.success) {
                            addColumnLocal(res.data);
                            setStatus(res.data.name);
                            setNewStatusName('');
                            setIsAddingStatus(false);
                          }
                        } catch {}
                      } else {
                        setIsAddingStatus(false);
                      }
                    }}
                    className="h-12 px-4 bg-blue-600 text-white rounded-2xl text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select 
                  className="w-full h-12 bg-input border border-main rounded-2xl px-4 text-sm font-semibold text-main outline-none focus:border-blue-500 transition-all cursor-pointer shadow-sm"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {columns.map(c => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                  {columns.length === 0 && (
                    <>
                      <option value="TO DO">TO DO</option>
                      <option value="IN PROGRESS">IN PROGRESS</option>
                      <option value="QA">QA</option>
                      <option value="DONE">DONE</option>
                    </>
                  )}
                </select>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold text-main flex justify-between px-1">
                Priority
                <button 
                  type="button"
                  onClick={() => setIsAddingPriority(true)}
                  className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline flex items-center gap-1"
                >
                  <Plus className="w-2.5 h-2.5" /> New Priority
                </button>
              </label>
              <div className="flex flex-col gap-2">
                {isAddingPriority ? (
                  <div className="flex gap-2">
                    <input 
                      autoFocus
                      placeholder="Enter new priority name (e.g. URGENT)..." 
                      className="flex-1 h-12 bg-card border-2 border-blue-500 rounded-2xl px-4 text-sm font-bold text-main outline-none"
                      value={newPriorityName}
                      onChange={e => setNewPriorityName(e.target.value)}
                    />
                    <button 
                      type="button"
                      onClick={() => {
                        if (newPriorityName.trim()) {
                          createMetadata({ name: newPriorityName.trim().toUpperCase(), label: newPriorityName.trim(), type: 'PRIORITY', color: 'bg-blue-500', order: priorities.length });
                          setPriority(newPriorityName.trim().toUpperCase());
                          setNewPriorityName('');
                        }
                        setIsAddingPriority(false);
                      }}
                      className="h-12 px-4 bg-blue-600 text-white rounded-2xl text-xs font-bold"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select 
                    className="w-full h-12 bg-input border border-main rounded-2xl px-4 text-sm font-semibold text-main outline-none focus:border-blue-500 transition-all cursor-pointer shadow-sm"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    required
                  >
                    <option value="" disabled>Select priority</option>
                    {priorities.map(p => (
                      <option key={p._id} value={p.name}>{p.label}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-sm font-bold text-main flex justify-between px-1">
                Scope
                <button 
                  type="button"
                  onClick={() => setIsAddingScope(true)}
                  className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline flex items-center gap-1"
                >
                  <Plus className="w-2.5 h-2.5" /> New Scope
                </button>
              </label>
              {isAddingScope ? (
                <div className="flex gap-2">
                  <input 
                    autoFocus
                    placeholder="Enter new scope (e.g. MOBILE)..." 
                    className="flex-1 h-12 bg-card border-2 border-blue-500 rounded-2xl px-4 text-sm font-bold text-main outline-none"
                    value={newScopeName}
                    onChange={e => setNewScopeName(e.target.value)}
                  />
                  <button 
                    type="button"
                    onClick={() => {
                      if (newScopeName.trim()) {
                         createMetadata({ name: newScopeName.trim().toUpperCase(), label: newScopeName.trim(), type: 'SCOPE', icon: 'Plus', order: scopes.length });
                         setScope(newScopeName.trim().toUpperCase());
                         setNewScopeName('');
                      }
                      setIsAddingScope(false);
                    }}
                    className="h-12 px-4 bg-blue-600 text-white rounded-2xl text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select 
                  className="w-full h-12 bg-input border border-main rounded-2xl px-4 text-sm font-semibold text-main outline-none focus:border-blue-500 transition-all cursor-pointer shadow-sm"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  required
                >
                  <option value="" disabled>Select scope</option>
                  {scopes.map(opt => (
                    <option key={opt._id} value={opt.name}>{opt.label}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold text-main px-1">Card Accent Color</label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTicketColor('')}
                  className={`h-11 px-4 rounded-xl border text-[10px] font-black uppercase tracking-widest ${ticketColor ? 'bg-input border-main text-muted hover:border-blue-400' : 'bg-blue-600 text-white border-transparent shadow-lg shadow-blue-500/20'}`}
                >
                  None
                </button>
                <div className="flex items-center gap-2.5 flex-wrap flex-1">
                  {TICKET_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setTicketColor(color)}
                      className={`w-9 h-9 rounded-2xl border-4 transition-all hover:scale-110 ${ticketColor === color ? 'border-card ring-2 ring-blue-500 shadow-md' : 'border-transparent'}`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Dates Row */}
          <div className="grid grid-cols-2 gap-4">
            <CustomDatePicker 
              label="Due Date"
              value={dueDate}
              onChange={setDueDate}
              placeholder="Select due date"
            />
            <CustomDatePicker 
              label="Expected Date"
              value={expectedDate}
              onChange={setExpectedDate}
              placeholder="Select expected date"
            />
          </div>

          {/* Checklist */}
          <div className="space-y-3 bg-input p-4 rounded-xl border border-main">
            <div className="flex justify-between items-center">
              <label className="text-sm font-semibold text-main">Checklist</label>
              <span className="text-xs text-muted">{checklist.length} items</span>
            </div>

            <div className="flex gap-2 items-start">
              <textarea
                rows={3}
                className="flex-1 min-h-[88px] bg-card border border-main rounded-lg px-3 py-2.5 text-sm text-main outline-none focus:border-[var(--accent)] transition-all placeholder:text-[var(--text-muted)] resize-none leading-6"
                placeholder={"Add checklist item...\nPress Shift+Enter for indented key points like a., b."}
                value={newCheckItem}
                onChange={e => setNewCheckItem(e.target.value)}
                onKeyDown={e => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  if (e.shiftKey) {
                    setNewCheckItem((prev) => appendChecklistSubpoint(prev));
                    return;
                  }
                  handleAddCheckItem();
                }}
              />
              <button 
                type="button"
                onClick={handleAddCheckItem}
                disabled={!newCheckItem.trim()}
                className="px-4 h-10 mt-1 bg-accent text-white rounded-lg text-xs font-semibold hover:opacity-90 transition-all disabled:opacity-30"
              >
                Add
              </button>
            </div>
            <p className="text-[11px] text-muted -mt-1">Press `Enter` to save the checklist item. Press `Shift+Enter` to add indented key points inside the same item.</p>

            {checklist.length > 0 && (
              <div className="space-y-1.5 mt-1">
                {checklist.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 bg-card px-3 py-2.5 rounded-lg border border-main">
                    <span className="w-5 h-5 mt-0.5 rounded bg-input flex items-center justify-center text-[10px] font-semibold text-muted">{idx+1}</span>
                    <span className="text-sm text-main flex-1 whitespace-pre-wrap leading-6">{item.title}</span>
                    <button 
                      type="button" 
                      onClick={() => setChecklist(prev => prev.filter((_, i) => i !== idx))}
                      className="p-1 mt-0.5 hover:bg-red-50 dark:hover:bg-red-950/30 text-[#acb3b7] hover:text-red-500 rounded transition-all"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Attachments */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-main flex items-center justify-between">
              Attachments (Up to 10 Items)
              <span className="text-xs font-normal text-muted">{attachedFiles.length}/10 uploaded</span>
            </label>
            <div className="group border-2 border-dashed border-main rounded-2xl p-6 flex flex-col items-center justify-center gap-2.5 hover:border-blue-500/50 hover:bg-blue-500/5 transition-all relative flex-1 min-h-[120px] cursor-pointer">
              <input 
                type="file" 
                multiple 
                accept="image/png, image/jpeg, image/jpg, application/pdf" 
                onChange={handleFileChange}
                disabled={attachedFiles.length >= 10}
                title="" 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed z-10"
              />
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <ImageIcon className="w-5 h-5 text-blue-500" />
              </div>
              <div className="text-center space-y-1">
                <p className="text-sm font-bold text-main">Drag and drop or click to upload</p>
                <p className="text-[11px] font-semibold text-muted">PNG, JPG, PDF up to 5MB</p>
              </div>
            </div>
            
            {attachedFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {attachedFiles.map((file, idx) => (
                  <div key={idx} className="relative w-16 h-16 rounded overflow-hidden border border-main group bg-input shrink-0">
                    {file.type === 'application/pdf' ? (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-black tracking-widest uppercase text-red-500 bg-red-50 dark:bg-red-950/20">
                        PDF
                      </div>
                    ) : (
                      <img src={URL.createObjectURL(file)} alt="preview" className="w-full h-full object-cover" />
                    )}
                    <button 
                      type="button"
                      onClick={() => setAttachedFiles(prev => prev.filter((_, i) => i !== idx))}
                      className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    >
                      <X className="w-4 h-4 text-white" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          </form>
          {/* Footer */}
          <div className="px-6 py-4 bg-input border-t border-main flex gap-3 justify-end">
            <button 
              type="button"
              onClick={onClose} 
              className="h-10 px-5 bg-card border border-main text-muted text-sm font-semibold rounded-xl hover:bg-input transition-all"
            >
              Cancel
            </button>
            <button 
              form="create-ticket-form"
              type="submit"
              disabled={creating || !selectedProjectId || !selectedBoardId || !title.trim()}
              className="h-10 px-7 bg-gradient-to-r from-[#005bc4] to-[#4388fd] text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-40 shadow-lg shadow-blue-500/20 hover:shadow-xl active:scale-[0.98] flex items-center gap-2"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create Ticket
            </button>
          </div>
        </>
        )}
      </div>
    </div>
  );
};
