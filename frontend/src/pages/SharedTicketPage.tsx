import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { ShieldAlert, ArrowRight, Ticket as TicketIcon, Loader2 } from 'lucide-react';
import { Logo } from '../components/Logo';

export default function SharedTicketPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, token: authToken } = useAuthStore();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ticketData, setTicketData] = useState<any>(null);

  useEffect(() => {
    const fetchSharedContext = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/shares/public/${token}`);
        setTicketData(res.data?.data || res.data);
        
        if (authToken && user) {
           // User is logged in, could redirect to ticket directly
        }
      } catch (err: any) {
        setError(err.message || 'The shared link is invalid or has expired.');
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchSharedContext();
  }, [token, authToken, user]);

  const handleAction = () => {
    if (authToken) {
      navigate('/');
    } else {
      navigate(`/accept-invite?token=implicit_${token}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-400 text-sm font-medium">
        <Loader2 className="w-5 h-5 animate-spin mr-3 text-blue-500" />
        Loading shared ticket...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center space-y-6">
         <div className="w-20 h-20 bg-red-50 border border-red-200 rounded-full flex items-center justify-center">
            <ShieldAlert className="w-10 h-10 text-red-500" />
         </div>
         <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">Link Not Found</h1>
            <p className="text-slate-500 text-sm max-w-md mx-auto">{error}</p>
         </div>
         <button onClick={() => navigate('/login')} className="px-6 py-3 bg-blue-600 text-white font-semibold text-sm rounded-2xl hover:bg-blue-700 transition-all shadow-sm">
            Go to Sign In
         </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-6">
      
      <div className="w-full max-w-[500px] space-y-8 animate-in fade-in zoom-in-95 duration-700">
        <div className="flex flex-col items-center text-center space-y-3">
          <Logo size="lg" />
          <div className="space-y-1">
             <h1 className="text-2xl font-bold tracking-tight text-slate-900">Shared Ticket</h1>
             <p className="text-slate-500 text-sm">Someone shared a ticket with you</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-10 rounded-3xl shadow-xl shadow-slate-200/50 space-y-6 text-center">
            <div className="w-20 h-20 bg-blue-50 border border-blue-200 rounded-2xl flex items-center justify-center mx-auto">
               <TicketIcon className="w-10 h-10 text-blue-500" />
            </div>

            <div className="space-y-3">
               <h2 className="text-xl font-bold text-slate-900 truncate px-4">{ticketData?.title || 'Ticket'}</h2>
               {ticketData?.description && (
                 <p className="text-slate-500 text-sm leading-relaxed px-4 line-clamp-3">
                    {ticketData.description}
                 </p>
               )}
            </div>

            <div className="h-px bg-slate-100 w-2/3 mx-auto" />

            <div className="space-y-3">
               <button 
                 onClick={handleAction}
                 className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl text-sm transition-all shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 group"
               >
                 {authToken ? 'Go to Dashboard' : 'Sign In to View'}
                 <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
               </button>
               
               {!authToken && (
                 <p className="text-xs text-slate-400">
                    You need to sign in or create an account to access this ticket.
                 </p>
               )}
            </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Infino Inc. All rights reserved.
        </p>
      </div>
    </div>
  );
}
