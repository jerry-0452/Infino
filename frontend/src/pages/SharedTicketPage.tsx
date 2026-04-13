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
  Loader2,
  ChevronLeft,
  LogIn,
  CheckCircle2,
  User,
  Mail
} from 'lucide-react';
import { TicketDetailModal } from '../modules/ticket/TicketDetailModal';
import { Logo } from '../components/Logo';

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
      const res: any = await api.post(`/shares/public/${token}/join`, {
        ...formData,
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
      <div className="fixed inset-0 bg-white dark:bg-slate-950 z-[200]">
        <TicketDetailModal 
          ticketId={ticket._id}
          onClose={() => navigate('/dashboard')}
          onUpdate={() => {}} 
        />
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[250] bg-blue-50 border border-blue-100 px-4 py-2 rounded-full pointer-events-none backdrop-blur-sm shadow-sm hidden md:block">
          <p className="text-[10px] font-bold uppercase tracking-widest text-blue-600 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> Shared Ticket Access
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
        <p className="text-sm font-semibold text-slate-500 animate-pulse">Loading secure ticket...</p>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-10 text-center shadow-xl space-y-6">
          <div className="w-20 h-20 bg-red-50 rounded-2xl flex items-center justify-center mx-auto">
            <Lock className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Access Restricted</h2>
          <p className="text-sm text-slate-500 leading-relaxed">{error || 'This share link is no longer available or has expired.'}</p>
          <button onClick={() => window.location.replace('/#/login')} className="w-full h-14 bg-slate-900 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all">
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 lg:p-12 font-inter">
      <div className="w-full max-w-[1000px] grid grid-cols-1 lg:grid-cols-2 bg-white rounded-[2.5rem] shadow-2xl border border-slate-200 overflow-hidden min-h-[600px]">
        
        {/* Left Aspect: Ticket Info */}
        <div className="p-10 lg:p-16 border-r border-slate-100 flex flex-col justify-between bg-slate-50/50">
           <div className="space-y-12">
              <Logo size="lg" />

              <div className="space-y-6">
                 <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest leading-none">Shared Ticket</span>
                 </div>
                 <h1 className="text-3xl lg:text-4xl font-bold text-slate-900 leading-tight tracking-tight">{ticket.title}</h1>
                 <p className="text-base text-slate-500 leading-relaxed line-clamp-4">{ticket.description || 'Sign in to view the full description and checklist for this ticket.'}</p>
              </div>

              <div className="flex flex-wrap gap-8">
                 <div className="space-y-1">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Priority</p>
                    <p className="text-xs font-bold text-slate-700 uppercase">{ticket.priority}</p>
                 </div>
                 <div className="space-y-1">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Scope</p>
                    <p className="text-xs font-bold text-slate-700 uppercase">{ticket.scope?.name || 'N/A'}</p>
                 </div>
              </div>
           </div>

           <div className="pt-10 border-t border-slate-200 flex items-center justify-between">
              <div className="flex -space-x-2">
                 {(ticket.assignedUsers || []).slice(0, 3).map((u: any, i: number) => (
                   <div key={i} className="w-10 h-10 rounded-full bg-white border-2 border-slate-100 flex items-center justify-center text-xs font-bold text-slate-600 shadow-sm uppercase">
                      {u.firstName?.[0]}{u.lastName?.[0]}
                   </div>
                 ))}
                 {ticket.assignedUsers?.length > 3 && (
                   <div className="w-10 h-10 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center text-[10px] font-bold text-slate-500">
                      +{ticket.assignedUsers.length - 3}
                   </div>
                 )}
              </div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Infino Collab</p>
           </div>
        </div>

        {/* Right Aspect: Auth Forms */}
        <div className="p-10 lg:p-16 flex flex-col items-center justify-center relative">
           
           {authMode === 'CHOICE' ? (
              <div className="w-full space-y-8 animate-in fade-in zoom-in-95 duration-500">
                <div className="text-center space-y-2 mb-4">
                   <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Identity Verification</h2>
                   <p className="text-sm text-slate-500">Please sign in to access this shared resource.</p>
                </div>

                <div className="space-y-4">
                   <button 
                    onClick={() => setAuthMode('LOGIN')}
                    className="w-full h-20 bg-white border-2 border-slate-100 hover:border-blue-500/30 rounded-2xl px-8 flex items-center justify-between transition-all group shadow-sm hover:shadow-md"
                   >
                     <div className="flex flex-col items-start gap-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-blue-600">Existing User</span>
                        <span className="text-[13px] font-semibold text-slate-900">Sign in with email</span>
                     </div>
                     <LogIn className="w-5 h-5 text-slate-300 group-hover:text-blue-600 transition-colors" />
                   </button>

                   <button 
                    onClick={() => setAuthMode('REGISTER')}
                    className="w-full h-20 bg-blue-600 hover:bg-blue-700 rounded-2xl px-8 flex items-center justify-between transition-all shadow-lg shadow-blue-600/20"
                   >
                     <div className="flex flex-col items-start gap-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-white/70">New to Infino?</span>
                        <span className="text-[13px] font-semibold text-white">Create your account</span>
                     </div>
                     <ArrowRight className="w-5 h-5 text-white" />
                   </button>
                </div>
              </div>
           ) : (
             <div className="w-full space-y-8 animate-in slide-in-from-right-8 duration-500">
                <div>
                   <button onClick={() => setAuthMode('CHOICE')} className="group text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2 hover:text-blue-600 mb-6 transition-colors">
                      <ChevronLeft className="w-4 h-4" />
                      Back
                   </button>
                   <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                     {authMode === 'LOGIN' ? 'Welcome Back' : 'Join Infino'}
                   </h2>
                   <p className="text-sm text-slate-500 mt-1">
                     {authMode === 'LOGIN' 
                       ? 'Verify your credentials to continue.' 
                       : `You must use a ${ticket?.projectId?.organizationId?.domain || 'business'} email to join this workspace.`}
                   </p>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-5">
                   {authError && (
                     <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3 text-red-600 text-xs font-semibold animate-in shake duration-300">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{authError}</span>
                     </div>
                   )}
                   
                   {authMode === 'REGISTER' && (
                     <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                           <label className="text-[10px] font-bold uppercase text-slate-500 ml-1 tracking-widest">First Name</label>
                           <div className="relative">
                             <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                             <input 
                              required
                              className="w-full h-12 bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-all"
                              placeholder="First name"
                              value={formData.firstName}
                              onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                             />
                           </div>
                        </div>
                        <div className="space-y-1.5">
                           <label className="text-[10px] font-bold uppercase text-slate-500 ml-1 tracking-widest">Last Name</label>
                           <div className="relative">
                             <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                             <input 
                              required
                              className="w-full h-12 bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-all"
                              placeholder="Last name"
                              value={formData.lastName}
                              onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                             />
                           </div>
                        </div>
                     </div>
                   )}

                   <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase text-slate-500 ml-1 tracking-widest">Email Address</label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input 
                          type="email"
                          required
                          className="w-full h-12 bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-all"
                          placeholder="your@email.com"
                          value={formData.email}
                          onChange={e => setFormData({ ...formData, email: e.target.value })}
                        />
                      </div>
                   </div>

                   <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase text-slate-500 ml-1 tracking-widest">Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input 
                          type="password"
                          required
                          className="w-full h-12 bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-all"
                          placeholder="••••••••"
                          value={formData.password}
                          onChange={e => setFormData({ ...formData, password: e.target.value })}
                        />
                      </div>
                   </div>

                   <button 
                    type="submit"
                    disabled={submitting}
                    className="w-full h-14 bg-blue-600 text-white rounded-2xl text-sm font-bold flex items-center justify-center gap-3 hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50 mt-4"
                   >
                     {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
                     {authMode === 'LOGIN' ? 'Sign In to View' : 'Join & View Ticket'}
                   </button>
                </form>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
