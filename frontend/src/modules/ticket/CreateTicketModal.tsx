import { useState, useEffect } from 'react';
import { X, Plus, Server, Layout, Database, Terminal, Shield, Brain, Loader2, AlertTriangle } from 'lucide-react';
import { useTicketStore } from '../../store/ticketStore';
import { useProjectStore } from '../../store/projectStore';
import { createTicket as apiCreateTicket } from '../../services/ticket.service';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  projectId?: string;
  boardId?: string;
  columnId?: string;
  initialStatus?: string;
}

const SCOPE_OPTIONS = [
  { value: 'FRONTEND', label: 'Frontend', icon: Layout },
  { value: 'BACKEND', label: 'Backend', icon: Server },
  { value: 'DATABASE', label: 'Database', icon: Database },
  { value: 'DEVOPS', label: 'DevOps', icon: Terminal },
  { value: 'UI/UX', label: 'UI/UX', icon: Brain },
  { value: 'QA', label: 'QA', icon: Shield },
  { value: 'OTHER', label: 'General', icon: Plus },
];

const PRIORITY_OPTIONS = [
  { value: 'LOW' as const, label: 'Low' },
  { value: 'MEDIUM' as const, label: 'Medium' },
  { value: 'HIGH' as const, label: 'High' },
  { value: 'CRITICAL' as const, label: 'Critical' },
];

const TICKET_COLORS = ['#60a5fa', '#34d399', '#f59e0b', '#f472b6', '#a78bfa', '#f87171'];

const appendChecklistSubpoint = (value: string) => {
  const lines = value.split('\n');
  const existingSubpoints = lines.slice(1).filter((line) => line.trim().length > 0).length;
  const nextLabel = String.fromCharCode(97 + existingSubpoints);
  return `${value}\n   ${nextLabel}. `;
};

export const CreateTicketModal = ({ isOpen, onClose, projectId: initialProjectId, boardId: initialBoardId, columnId: initialColumnId, initialStatus }: Props) => {
  const { addTicket } = useTicketStore();
  const { projects, boards, activeBoard } = useProjectStore();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId || '');
  const [selectedBoardId, setSelectedBoardId] = useState(initialBoardId || '');
  const [scope, setScope] = useState('OTHER');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM');
  const [ticketColor, setTicketColor] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [status, setStatus] = useState(initialStatus || 'TO DO');
  const [checklist, setChecklist] = useState<{ title: string; isDone: boolean }[]>([]);
  const [newCheckItem, setNewCheckItem] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0]._id);
    }
  }, [projects, selectedProjectId]);

  useEffect(() => {
    if (!selectedProjectId) return;
    const availableBoards = boards.filter((board) => board.projectId === selectedProjectId);
    if (availableBoards.length === 0) return;
    if (!selectedBoardId || !availableBoards.some((board) => board._id === selectedBoardId)) {
      setSelectedBoardId(initialBoardId && availableBoards.some((board) => board._id === initialBoardId) ? initialBoardId : availableBoards[0]._id);
    }
  }, [boards, selectedProjectId, selectedBoardId, initialBoardId]);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setDescription('');
      setPriority('MEDIUM');
      setTicketColor('');
      setScope('OTHER');
      setDueDate('');
      setExpectedDate('');
      setStatus(initialStatus || 'TO DO');
      setChecklist([]);
      setNewCheckItem('');
      setError('');
      if (initialProjectId) setSelectedProjectId(initialProjectId);
      if (initialBoardId) setSelectedBoardId(initialBoardId);
      else if (activeBoard?._id) setSelectedBoardId(activeBoard._id);
    }
  }, [isOpen, initialProjectId, initialBoardId, initialStatus, activeBoard]);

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
      const payload: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim(),
        priority,
        scope,
        projectId: selectedProjectId,
        boardId: selectedBoardId,
        ...(initialColumnId ? { columnId: initialColumnId } : {}),
        color: ticketColor,
        status: status || 'TO DO'
      };
      
      if (dueDate) payload.dueDate = dueDate;
      if (expectedDate) payload.expectedDate = expectedDate;
      if (checklist.length > 0) {
        payload.checklist = checklist.map((c, i) => ({ title: c.title, isDone: false, order: i }));
      }

      const res = await apiCreateTicket(payload);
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 md:p-10">
      <div className="absolute inset-0 bg-black/30 dark:bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative w-full max-w-2xl max-h-[90vh] bg-card rounded-2xl shadow-2xl border border-main flex flex-col font-inter overflow-hidden">
        
        {/* Progress Bar */}
        {creating && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#eaeff2] overflow-hidden z-50">
            <div className="h-full w-1/2 bg-gradient-to-r from-[#005bc4] to-[#4388fd] animate-pulse" />
          </div>
        )}

        {/* Header */}
        <div className="px-6 py-5 flex justify-between items-center border-b border-main">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-[#005bc4] to-[#4388fd] rounded-xl flex items-center justify-center text-white">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-main">Create Ticket</h2>
              <p className="text-xs text-muted">Add a new task to your project</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center hover:bg-input rounded-lg text-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form id="create-ticket-form" onSubmit={handleCreate} className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
          
          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 rounded-xl text-sm font-medium flex items-center gap-3">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-main">Title *</label>
            <input 
              autoFocus
              className="w-full bg-input border border-main rounded-xl px-4 py-3 text-sm font-medium text-main focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 transition-all placeholder:text-[var(--text-muted)]" 
              placeholder="What needs to be done?" 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-main">Description</label>
            <textarea 
              className="w-full bg-input border border-main rounded-xl px-4 py-3 text-sm text-main focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 transition-all min-h-[100px] resize-none placeholder:text-[var(--text-muted)]" 
              placeholder="Add details about this task..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-main">Project *</label>
              <select 
                className="w-full h-10 bg-input border border-main rounded-xl px-3 text-sm font-medium text-main outline-none focus:border-[var(--accent)] transition-all cursor-pointer"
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

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-main">Board *</label>
              <select
                className="w-full h-10 bg-input border border-main rounded-xl px-3 text-sm font-medium text-main outline-none focus:border-[var(--accent)] transition-all cursor-pointer"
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

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-main">Status</label>
              <select 
                className="w-full h-10 bg-input border border-main rounded-xl px-3 text-sm font-medium text-main outline-none focus:border-[var(--accent)] transition-all cursor-pointer"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {['TO DO', 'IN PROGRESS', 'QA', 'DONE'].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Priority */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-main">Priority</label>
            <div className="flex gap-2">
              {PRIORITY_OPTIONS.map(p => (
                <button 
                  key={p.value} 
                  type="button"
                  onClick={() => setPriority(p.value)}
                  className={`flex-1 h-9 rounded-lg text-xs font-semibold transition-all border ${priority === p.value ? 'bg-accent text-white border-transparent' : 'bg-input border-main text-muted hover:border-[var(--text-muted)]'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scope */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-main">Scope</label>
            <select 
              className="w-full h-10 bg-input border border-main rounded-xl px-3 text-sm font-medium text-main outline-none focus:border-[var(--accent)] transition-all cursor-pointer"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              {SCOPE_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-main">Card Color</label>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setTicketColor('')}
                className={`h-9 px-3 rounded-lg border text-xs font-semibold ${ticketColor ? 'bg-input border-main text-muted' : 'bg-accent text-white border-transparent'}`}
              >
                Default
              </button>
              {TICKET_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setTicketColor(color)}
                  className={`w-9 h-9 rounded-lg border-2 ${ticketColor === color ? 'border-main scale-105' : 'border-transparent'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          {/* Dates Row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-main">Due Date</label>
              <input 
                type="date"
                className="w-full h-10 bg-input border border-main rounded-xl px-3 text-sm text-main outline-none focus:border-[var(--accent)] transition-all"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-main">Expected Date</label>
              <input 
                type="date"
                className="w-full h-10 bg-input border border-main rounded-xl px-3 text-sm text-main outline-none focus:border-[var(--accent)] transition-all"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
              />
            </div>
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
      </div>
    </div>
  );
};
