import { useState } from 'react';
import { X, Layout, ArrowRight } from 'lucide-react';
import { useProjectStore } from '../../store/projectStore';
import { useAuthStore } from '../../store/authStore';
import { createProject as apiCreateProject } from '../../services/project.service';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const CreateProjectModal = ({ isOpen, onClose }: Props) => {
  const { addProject } = useProjectStore();
  const { user } = useAuthStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !user?.memberships?.[0]) return;
    
    setLoading(true);
    try {
      const res = await apiCreateProject({ 
         name, 
         orgId: user.memberships[0].organizationId 
      });
      
      if (res.success) {
        addProject(res.data);
        onClose();
        setName('');
        setDescription('');
      }
    } catch (err) {
      console.error('Project creation failed', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center p-6 transition-all duration-500 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-md animate-in fade-in duration-500" onClick={onClose} />
      
      <div className={`relative w-full max-w-xl bg-card rounded-[3.5rem] shadow-2xl border border-main overflow-hidden transition-all duration-700 ${isOpen ? 'translate-y-0 scale-100' : 'translate-y-20 scale-95 opacity-0'} flex flex-col font-inter`}>
        <div className="px-12 pt-12 pb-8 flex justify-between items-start bg-sidebar border-b border-main">
          <div className="flex items-center gap-6">
             <div className="w-16 h-16 bg-accent rounded-[1.75rem] shadow-2xl shadow-[var(--accent)]/20 flex items-center justify-center text-white border-4 border-[var(--bg-card)] transition-all">
                <Layout className="w-8 h-8" />
             </div>
             <div className="space-y-1">
               <h2 className="text-3xl font-black text-main tracking-tighter uppercase leading-none">New Scope</h2>
               <p className="text-[10px] font-black text-muted uppercase tracking-[0.3em]">Initialize Project Node</p>
             </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 flex items-center justify-center hover:bg-input rounded-xl transition-all text-muted hover:text-main border border-transparent hover:border-main">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="p-12 space-y-10 custom-scrollbar">
          <div className="space-y-4">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-muted ml-1">Identification Label</label>
            <input 
              autoFocus
              className="w-full bg-input border border-main rounded-xl px-8 py-5 text-xl font-black tracking-tighter text-main focus:outline-none focus:ring-4 focus:ring-[var(--accent)]/10 focus:border-[var(--accent)] transition-all placeholder-[var(--text-muted)] shadow-inner" 
              placeholder="Project Name (e.g. Q4 Execution)" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

           <div className="space-y-4">
             <label className="text-[10px] font-black uppercase tracking-[0.2em] text-muted ml-1">Technical Rationale (Documentation)</label>
             <textarea 
               className="w-full bg-input border border-main rounded-2xl p-6 text-[13px] font-bold text-main focus:outline-none focus:ring-4 focus:ring-[var(--accent)]/10 focus:border-[var(--accent)] transition-all placeholder-[var(--text-muted)] min-h-[120px] resize-none shadow-inner leading-relaxed" 
               placeholder="Define the scope and objectives of this project node..."
               value={description}
               onChange={(e) => setDescription(e.target.value)}
             />
           </div>

           <div className="flex gap-4 pt-4 border-t border-main">
             <button 
               type="button"
               onClick={onClose}
               className="flex-1 h-14 bg-card border border-main text-muted text-[10px] font-black uppercase tracking-[0.2em] rounded-xl transition-all hover:bg-input active:scale-95 shadow-sm"
             >
               Decline
             </button>
             <button 
               type="submit"
               disabled={loading || !name.trim()}
               className="flex-[2] h-14 bg-accent text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-xl transition-all hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-[var(--accent)]/20 active:scale-95 flex items-center justify-center gap-3"
             >
               {loading ? <div className="size-4 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : (
                 <>
                   Establish Scope
                   <ArrowRight className="w-4 h-4" />
                 </>
               )}
             </button>
           </div>
        </form>
      </div>
    </div>
  );
};
