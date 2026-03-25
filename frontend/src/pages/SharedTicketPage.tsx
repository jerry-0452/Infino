import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getSharedTicket } from '../services/share.service';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { 
  UserPlus, 
  Lock, 
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Zap,
  Loader2,
  ChevronRight
} from 'lucide-react';

export default function SharedTicketPage() {
  const { token } = useParams<{ token: string }>();
  const { user, login } = useAuthStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [ticket, setTicket] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Onboarding Form State
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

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

  const handleOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setOnboardingError(null);
    try {
      const res: any = await api.post(`/shares/public/${token}/join`, formData);
      if (res.success) {
        login(res.data.user, res.data.token);
        // Successful onboarding, now we have access
        navigate('/tickets');
      }
    } catch (err: any) {
      setOnboardingError(err.response?.data?.message || 'Failed to complete onboarding. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthorizedAccess = () => {
    if (!ticket) return;
    // Check if user is a member of the project
    const currentUserId = (user as any)?._id || (user as any)?.userId;
    const isMember = ticket.projectId?.members?.some((m: any) => (m.userId?._id || m.userId) === currentUserId);
    
    if (isMember) {
      navigate('/tickets');
    } else {
      setShowOnboarding(true); 
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin mb-6" />
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-500 animate-pulse">Decrypting Access Token</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-card border border-red-500/20 rounded-[2.5rem] p-10 text-center space-y-6">
          <div className="w-20 h-20 bg-red-500/10 rounded-3xl flex items-center justify-center mx-auto">
            <Lock className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-2xl font-black text-main tracking-tight">Access Restricted</h2>
          <p className="text-sm text-muted leading-relaxed">{error}</p>
          <Link to="/login" className="block w-full py-4 bg-input border border-main rounded-2xl text-xs font-black uppercase tracking-widest text-main hover:bg-main transition-all">
            Return to Nexus
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 lg:p-8 font-inter">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 bg-card rounded-[3rem] shadow-2xl border border-main overflow-hidden min-h-[700px]">
        
        {/* Left Aspect: Ticket Preview */}
        <div className="p-10 lg:p-14 bg-input/10 border-r border-main flex flex-col justify-between">
           <div className="space-y-12">
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
                    <ShieldCheck className="w-6 h-6 text-white" />
                 </div>
                 <span className="text-[11px] font-black uppercase tracking-[0.3em] text-main">Infino Nexus</span>
              </div>

              <div className="space-y-6">
                 <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-600/10 border border-blue-500/20 rounded-full">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                    <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest">Incoming Collaboration Request</span>
                 </div>
                 <h1 className="text-4xl font-black text-main leading-tight tracking-tight">{ticket.title}</h1>
                 <p className="text-base text-muted leading-relaxed line-clamp-4">{ticket.description || 'No specialized description provided for this mission aspect.'}</p>
              </div>

              <div className="grid grid-cols-2 gap-8">
                 <div className="space-y-1">
                    <p className="text-[9px] font-black text-muted uppercase tracking-widest">Priority Tier</p>
                    <p className="text-sm font-bold text-main uppercase">{ticket.priority}</p>
                 </div>
                 <div className="space-y-1">
                    <p className="text-[9px] font-black text-muted uppercase tracking-widest">Expiration</p>
                    <p className="text-sm font-bold text-main uppercase">Mission Active</p>
                 </div>
              </div>
           </div>

           <div className="pt-10 border-t border-main">
              <div className="flex -space-x-3 mb-4">
                 {(ticket.assignedUsers || []).slice(0, 5).map((u: any, i: number) => (
                   <div key={i} className="w-10 h-10 rounded-full bg-input border-2 border-card flex items-center justify-center text-xs font-black text-muted shadow-sm uppercase">
                      {u.firstName?.[0]}
                   </div>
                 ))}
                 <div className="w-10 h-10 rounded-full bg-blue-600 border-2 border-card flex items-center justify-center text-[10px] font-black text-white shadow-sm">
                    {ticket.assignedUsers?.length || 0}
                 </div>
              </div>
              <p className="text-[10px] font-black text-muted uppercase tracking-widest">Join the tactical unit assigned to this sector</p>
           </div>
        </div>

        {/* Right Aspect: Action / Onboarding */}
        <div className="p-10 lg:p-14 flex flex-col items-center justify-center bg-card">
           {!showOnboarding && !user ? (
             <div className="w-full space-y-8 animate-in fade-in duration-500 text-center">
                <div className="w-20 h-20 bg-blue-600/10 rounded-[2rem] flex items-center justify-center mx-auto mb-2">
                   <UserPlus className="w-10 h-10 text-blue-600" />
                </div>
                <div className="space-y-2">
                   <h2 className="text-2xl font-black text-main uppercase tracking-tight">Identity Required</h2>
                   <p className="text-sm text-muted">This ticket is part of a secure project. Please authenticate to establish a collaboration link.</p>
                </div>

                <div className="space-y-4 pt-4">
                   <button 
                    onClick={() => setShowOnboarding(true)}
                    className="w-full h-16 bg-blue-600 text-white rounded-3xl text-sm font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-blue-700 transition-all shadow-xl shadow-blue-600/20"
                   >
                     Initialize Onboarding
                     <ArrowRight className="w-5 h-5" />
                   </button>
                   <Link to="/login" className="block w-full text-[10px] font-black text-muted uppercase tracking-widest hover:text-blue-500 transition-colors">
                      Already have an operative account? Login
                   </Link>
                </div>
             </div>
           ) : !showOnboarding && user ? (
              <div className="w-full space-y-8 animate-in fade-in duration-500 text-center">
                <div className="w-20 h-20 bg-emerald-500/10 rounded-[2rem] flex items-center justify-center mx-auto mb-2">
                   <Zap className="w-10 h-10 text-emerald-500" />
                </div>
                <div className="space-y-2">
                   <h2 className="text-2xl font-black text-main uppercase tracking-tight">Active Operative Verified</h2>
                   <p className="text-sm text-muted">Acknowledge: You are currently logged in. Proceed to synchronize with the mission dashboard.</p>
                </div>

                <button 
                  onClick={handleAuthorizedAccess}
                  className="w-full h-16 bg-blue-600 text-white rounded-3xl text-sm font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-blue-700 transition-all shadow-xl shadow-blue-600/20"
                >
                  Enter Mission Command
                  <ArrowRight className="w-5 h-5" />
                </button>
             </div>
           ) : (
             <div className="w-full space-y-8 animate-in slide-in-from-right-8 duration-500">
                <div>
                   <button onClick={() => setShowOnboarding(false)} className="text-[10px] font-black text-muted uppercase tracking-widest flex items-center gap-2 hover:text-main mb-6">
                      <ChevronRight className="w-4 h-4 rotate-180" /> Back
                   </button>
                   <h2 className="text-2xl font-black text-main uppercase tracking-tight">operative onboarding</h2>
                   <p className="text-sm text-muted mt-1">Establish your credentials to gain mission access.</p>
                </div>

                <form onSubmit={handleOnboarding} className="space-y-5">
                   {onboardingError && (
                     <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 text-red-500 text-xs font-bold">
                        <AlertCircle className="w-4 h-4" />
                        {onboardingError}
                     </div>
                   )}
                   
                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted ml-1">First Name</label>
                         <input 
                          required
                          className="w-full h-12 bg-input border border-main rounded-xl px-4 text-sm font-bold text-main outline-none focus:border-blue-500 transition-all"
                          placeholder="John"
                          value={formData.firstName}
                          onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                         />
                      </div>
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted ml-1">Last Name</label>
                         <input 
                          required
                          className="w-full h-12 bg-input border border-main rounded-xl px-4 text-sm font-bold text-main outline-none focus:border-blue-500 transition-all"
                          placeholder="Doe"
                          value={formData.lastName}
                          onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                         />
                      </div>
                   </div>

                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-muted ml-1">Business Email</label>
                      <input 
                        type="email"
                        required
                        className="w-full h-12 bg-input border border-main rounded-xl px-4 text-sm font-bold text-main outline-none focus:border-blue-500 transition-all"
                        placeholder="john@company.com"
                        value={formData.email}
                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                      />
                   </div>

                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-muted ml-1">Security Password</label>
                      <input 
                        type="password"
                        required
                        className="w-full h-12 bg-input border border-main rounded-xl px-4 text-sm font-bold text-main outline-none focus:border-blue-500 transition-all"
                        placeholder="Min 8 characters"
                        value={formData.password}
                        onChange={e => setFormData({ ...formData, password: e.target.value })}
                      />
                   </div>

                   <button 
                    type="submit"
                    disabled={submitting}
                    className="w-full h-16 bg-blue-600 text-white rounded-3xl text-sm font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-blue-700 transition-all shadow-xl shadow-blue-600/20 active:scale-[0.98] disabled:opacity-50 mt-4"
                   >
                     {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5" />}
                     Establish Link
                   </button>
                </form>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
