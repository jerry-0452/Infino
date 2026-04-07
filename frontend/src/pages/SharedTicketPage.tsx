import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getSharedTicket } from '../services/share.service';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { 
  Lock, 
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Zap,
  Loader2,
  ChevronRight,
  LogIn
} from 'lucide-react';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';

export default function SharedTicketPage() {
  const { token } = useParams<{ token: string }>();
  const { user, login } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [ticket, setTicket] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Auth Form State
  const [authMode, setAuthMode] = useState<'CHOICE' | 'LOGIN' | 'REGISTER'>('CHOICE');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [hasJoined, setHasJoined] = useState(false);

  // If the user was already logged in and is part of the project, we can just show them the ticket
  const isAlreadyMember = user && ticket?.projectId?.members?.some((m: any) => (m.userId?._id || m.userId) === ((user as any)?._id || (user as any)?.userId));

  useEffect(() => {
    if (!token) return;

    const fetchSharedTicket = async () => {
      try {
        const res: any = await getSharedTicket(token);
        if (res.success) {
          setTicket(res.data.ticket);
        }
      } catch (err: any) {
        setError(err.response?.data?.message || 'This share link is invalid or has expired.');
      } finally {
        setLoading(false);
      }
    };

    fetchSharedTicket();
  }, [token]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthError(null);
    try {
      // both login and register are handled by join endpoint (it verifies password if exists)
      const res: any = await api.post(`/shares/public/${token}/join`, {
        ...formData,
        // if mode is login, we just send email and pass, but backend expects firstName/lastName for object creation if it doesn't exist
        // so we can just send dummy data if it's login, though backend doesn't care if user exists
        firstName: authMode === 'LOGIN' ? 'Existing' : formData.firstName,
        lastName: authMode === 'LOGIN' ? 'User' : formData.lastName,
      });
      if (res.success) {
        login(res.data.user, res.data.token);
        setHasJoined(true);
      }
    } catch (err: any) {
      setAuthError(err.response?.data?.message || 'Authentication failed. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const showTicketModal = hasJoined || isAlreadyMember;

  if (showTicketModal) {
    return (
      <div className="fixed inset-0 bg-slate-950 z-[200]">
        <TicketDetailModal 
          ticketId={ticket._id}
          onClose={() => navigate('/dashboard')}
          onUpdate={() => {}} 
        />
        {/* Helper overlay text */}
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[250] bg-blue-600/10 border border-blue-500/20 px-4 py-2 rounded-full pointer-events-none backdrop-blur-sm">
          <p className="text-[10px] font-black uppercase tracking-widest text-blue-500 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> Secure Share View
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0e0e10] flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 border-4 border-[#00E5FF]/20 border-t-[#00E5FF] rounded-full animate-spin mb-6 shadow-[0_0_20px_rgba(0,229,255,0.2)]" />
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#00E5FF] animate-pulse">Decrypting Access Token</p>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="min-h-screen bg-[#0e0e10] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-card border border-red-500/10 rounded-[2.5rem] p-10 text-center space-y-6">
          <div className="w-20 h-20 bg-red-500/10 rounded-3xl flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(239,68,68,0.1)]">
            <Lock className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-2xl font-black text-main tracking-tight uppercase">Access Restricted</h2>
          <p className="text-sm text-white/40 leading-relaxed font-medium">{error || 'This mission packet is no longer available in the active directory.'}</p>
          <button onClick={() => navigate('/login')} className="h-14 px-8 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 transition-all">
            Return to Nexus
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0e0e10] flex items-center justify-center p-4 lg:p-12 font-manrope selection:bg-[#00E5FF]/30">
      
      {/* Cinematic Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none opacity-20">
         <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/20 blur-[120px] rounded-full" />
         <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-[#00E5FF]/10 blur-[120px] rounded-full" />
      </div>

      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 rounded-[3.5rem] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)] border border-white/[0.03] overflow-hidden min-h-[720px] relative z-10 backdrop-blur-3xl bg-white/[0.01]">
        
        {/* Left Aspect: Ticket Intelligence Preview */}
        <div className="p-10 lg:p-16 bg-white/[0.01] border-r border-white/[0.03] flex flex-col justify-between">
           <div className="space-y-16">
              <div className="flex items-center gap-4">
                 <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-[0_8px_20px_rgba(37,99,235,0.4)]">
                    <ShieldCheck className="w-7 h-7 text-white" />
                 </div>
                 <div className="flex flex-col">
                    <span className="text-[12px] font-black uppercase tracking-[0.4em] text-white">Infino Nexus</span>
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#00E5FF]">Secure Entry Gateway</span>
                 </div>
              </div>

              <div className="space-y-8">
                 <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-blue-600/10 border border-blue-500/20 rounded-full">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.8)]" />
                    <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Incoming Secure Shared Packet</span>
                 </div>
                 <h1 className="text-4xl lg:text-5xl font-black text-white leading-[1.1] tracking-tight drop-shadow-sm">{ticket.title}</h1>
                 <p className="text-lg text-white/40 leading-relaxed font-medium line-clamp-4 max-w-sm">{ticket.description || 'Secure packet requires identity clearance to view tactical description.'}</p>
              </div>

              <div className="grid grid-cols-2 gap-10">
                 <div className="space-y-2">
                    <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">Priority Tier</p>
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/5 rounded-lg">
                       <p className="text-xs font-black text-white uppercase tracking-wider">{ticket.priority}</p>
                    </div>
                 </div>
                 <div className="space-y-2">
                    <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">Protocol</p>
                    <p className="text-xs font-black text-white uppercase tracking-wider">Encrypted Link</p>
                 </div>
              </div>
           </div>

           <div className="pt-12 border-t border-white/[0.03] flex items-center justify-between">
              <div className="flex -space-x-3">
                 {(ticket.assignedUsers || []).slice(0, 4).map((u: any, i: number) => (
                   <div key={i} className="w-11 h-11 rounded-2xl bg-[#131315] border-2 border-[#1a1a1c] flex items-center justify-center text-xs font-black text-white/60 shadow-lg uppercase group hover:-translate-y-1 transition-all">
                      {u.firstName?.[0]}
                   </div>
                 ))}
                 <div className="w-11 h-11 rounded-2xl bg-blue-600 border-2 border-[#1a1a1c] flex items-center justify-center text-[10px] font-black text-white shadow-lg">
                    +{ticket.assignedUsers?.length || 0}
                 </div>
              </div>
              <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] italic">Authentication Required</p>
           </div>
        </div>

        {/* Right Aspect: Identity Verification / Portal */}
        <div className="p-10 lg:p-16 flex flex-col items-center justify-center bg-[#0e0e10] relative">
           
           {/* If logged in but not a member (Needs to Join) */}
           {user && !isAlreadyMember && authMode === 'CHOICE' ? (
              <div className="w-full space-y-10 animate-in zoom-in-95 duration-700 text-center">
                <div className="w-24 h-24 bg-emerald-500/10 rounded-[2.5rem] flex items-center justify-center mx-auto mb-2 shadow-[0_20px_40px_-10px_rgba(16,185,129,0.2)] border border-emerald-500/20">
                   <Zap className="w-12 h-12 text-emerald-500" />
                </div>
                <div className="space-y-3">
                   <h2 className="text-3xl font-black text-white uppercase tracking-tight">Active Operative</h2>
                   <p className="text-sm text-white/40 font-medium leading-relaxed max-w-[280px] mx-auto">Authorize this share link to sync the mission packet to your active dashboard.</p>
                </div>
                <button 
                 onClick={() => {
                   setFormData(prev => ({ ...prev, email: (user as any).email }));
                   setAuthMode('LOGIN');
                 }}
                 className="w-full h-16 bg-blue-600 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] flex items-center justify-center gap-3 hover:bg-blue-700 transition-all shadow-[0_15px_30px_rgba(37,99,235,0.3)] hover:shadow-[0_20px_40px_rgba(37,99,235,0.4)] active:scale-[0.98]"
                >
                  Join Mission Protocol
                  <ArrowRight className="w-5 h-5" />
                </button>
             </div>
           ) : authMode === 'CHOICE' ? (
              <div className="w-full space-y-10 animate-in fade-in zoom-in-95 duration-700">
                <div className="text-center space-y-3 mb-4">
                   <div className="w-16 h-16 bg-blue-600/10 rounded-2xl flex items-center justify-center mx-auto border border-blue-500/20 mb-6">
                      <ShieldCheck className="w-10 h-10 text-blue-600" />
                   </div>
                   <h2 className="text-3xl font-black text-white uppercase tracking-tight">Access Protocol</h2>
                   <p className="text-sm text-white/40 font-medium">Verify your identity to decrypt packet.</p>
                </div>

                <div className="space-y-4">
                   <button 
                    onClick={() => setAuthMode('LOGIN')}
                    className="group w-full h-24 bg-white/[0.02] border border-white/[0.05] hover:border-[#00E5FF]/30 rounded-[2.5rem] px-8 flex items-center justify-between transition-all duration-300 hover:bg-white/[0.04] shadow-xl"
                   >
                     <div className="flex flex-col items-start gap-1">
                        <span className="text-[12px] font-black uppercase tracking-widest text-[#00E5FF]">Existing Operative</span>
                        <span className="text-[10px] font-bold text-white/30 uppercase tracking-wider">Access with credentials</span>
                     </div>
                     <LogIn className="w-6 h-6 text-white/20 group-hover:text-[#00E5FF] transition-colors" />
                   </button>

                   <button 
                    onClick={() => setAuthMode('REGISTER')}
                    className="group w-full h-24 bg-blue-600 hover:bg-blue-700 rounded-[2.5rem] px-8 flex items-center justify-between transition-all duration-300 shadow-[0_20px_40px_rgba(37,99,235,0.2)] hover:shadow-[0_25px_50px_rgba(37,99,235,0.3)]"
                   >
                     <div className="flex flex-col items-start gap-1">
                        <span className="text-[12px] font-black uppercase tracking-widest text-white">New Recruit</span>
                        <span className="text-[10px] font-bold text-white/60 uppercase tracking-wider">Onboard into Infino</span>
                     </div>
                     <ArrowRight className="w-6 h-6 text-white group-hover:translate-x-1 transition-transform" />
                   </button>
                </div>
              </div>
           ) : (
             <div className="w-full space-y-10 animate-in slide-in-from-right-12 duration-500">
                <div className="relative">
                   <button onClick={() => setAuthMode('CHOICE')} className="group text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 hover:text-[#00E5FF] mb-10 transition-colors">
                      <div className="w-7 h-7 bg-white/5 rounded-lg flex items-center justify-center group-hover:bg-[#00E5FF]/10">
                         <ChevronRight className="w-4 h-4 rotate-180" />
                      </div>
                      Back to Protocol Selection
                   </button>
                   <h2 className="text-3xl font-black text-white uppercase tracking-tight">
                     {authMode === 'LOGIN' ? 'Access Link' : 'Initialize Identity'}
                   </h2>
                   <p className="text-sm text-white/40 font-medium mt-2">
                     {authMode === 'LOGIN' ? 'Verify your security credentials.' : 'Establish your operative profile for mission access.'}
                   </p>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-6">
                   {authError && (
                     <div className="p-5 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-4 text-red-400 text-xs font-bold animate-in bounce-in duration-300">
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        <span className="leading-tight uppercase tracking-wider">{authError}</span>
                     </div>
                   )}
                   
                   {authMode === 'REGISTER' && (
                     <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                           <label className="text-[10px] font-black uppercase text-white/30 ml-2 tracking-[0.2em]">First Name</label>
                           <input 
                            required
                            className="w-full h-14 bg-white/[0.03] border border-white/[0.05] rounded-2xl px-6 text-sm font-bold text-white outline-none focus:border-[#00E5FF] transition-all placeholder:text-white/10"
                            placeholder="OPERATIVE"
                            value={formData.firstName}
                            onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                           />
                        </div>
                        <div className="space-y-2">
                           <label className="text-[10px] font-black uppercase text-white/30 ml-2 tracking-[0.2em]">Last Name</label>
                           <input 
                            required
                            className="w-full h-14 bg-white/[0.03] border border-white/[0.05] rounded-2xl px-6 text-sm font-bold text-white outline-none focus:border-[#00E5FF] transition-all placeholder:text-white/10"
                            placeholder="ALPHA"
                            value={formData.lastName}
                            onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                           />
                        </div>
                     </div>
                   )}

                   <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-white/30 ml-2 tracking-[0.2em]">Access Email</label>
                      <input 
                        type="email"
                        required
                        className="w-full h-14 bg-white/[0.03] border border-white/[0.05] rounded-2xl px-6 text-sm font-bold text-white outline-none focus:border-[#00E5FF] transition-all placeholder:text-white/10"
                        placeholder="HQ@INFINO.IO"
                        value={formData.email}
                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                      />
                   </div>

                   <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-white/30 ml-2 tracking-[0.2em]">Security Key</label>
                      <input 
                        type="password"
                        required
                        className="w-full h-14 bg-white/[0.03] border border-white/[0.05] rounded-2xl px-6 text-sm font-bold text-white outline-none focus:border-[#00E5FF] transition-all placeholder:text-white/10"
                        placeholder="••••••••"
                        value={formData.password}
                        onChange={e => setFormData({ ...formData, password: e.target.value })}
                      />
                   </div>

                   <button 
                    type="submit"
                    disabled={submitting}
                    className="w-full h-16 bg-blue-600 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.35em] flex items-center justify-center gap-4 hover:bg-blue-700 transition-all shadow-[0_20px_40px_rgba(37,99,235,0.3)] active:scale-[0.98] disabled:opacity-50 mt-6"
                   >
                     {submitting ? <Loader2 className="w-6 h-6 animate-spin" /> : <ShieldCheck className="w-6 h-6" />}
                     {authMode === 'LOGIN' ? 'Verify Credentials' : 'Initialize Profile'}
                   </button>
                </form>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
