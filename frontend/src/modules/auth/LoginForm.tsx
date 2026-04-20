import { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { loginUser } from '../../services/auth.service';
import { chatAuthSync } from '../../services/chatAuthSync';
import { Mail, Lock, Loader2, ArrowRight, AlertCircle, Eye, EyeOff } from 'lucide-react';
export const LoginForm = ({ onForgot, onSignup }: { onForgot: () => void; onSignup: () => void }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  const login = useAuthStore(state => state.login);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    // Trim values to avoid issues with unexpected whitespace
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();

    try {
      const res: any = await loginUser({ email: cleanEmail, password: cleanPassword });
      if (res.success && res.data?.token) {
        const userData = { 
          ...res.data.user, 
          _id: res.data.user.userId || res.data.user._id || res.data.user.id 
        };
        
        // ─── E2E: SYNC CHAT KEYS ──────
        try {
          await chatAuthSync.syncKeysOnLogin(
            userData._id, 
            cleanPassword, 
            cleanEmail, 
            res.data.user
          );
        } catch (syncError) {
          console.error('Chat decryption sync failed:', syncError);
          setError(syncError instanceof Error
            ? syncError.message
            : 'Chat key restore failed. Please verify password or recover from your previous device before continuing.');
          return;
        }

        // Update store
        login(userData, res.data.token);
        
        // Use window.location.href for a full refresh and reliable redirect
        window.location.href = '/dashboard';
      } else {
        setError('Invalid response from server. Token missing.');
      }
    } catch (err: any) {
      setError(err.message || 'The password you entered is incorrect. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">      
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-600 ml-1">Work Email</label>
        <div className="relative group">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
            <Mail className="w-4 h-4" />
          </div>
          <input 
            type="email" 
            className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-900 placeholder-slate-400" 
            placeholder="name@company.com" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            required 
            disabled={loading}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between items-center ml-1">
          <label className="text-xs font-semibold text-slate-600">Password</label>
          <button 
            type="button" 
            onClick={onForgot}
            className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 transition-colors"
          >
            Forgot?
          </button>
        </div>
        <div className="relative group">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
            <Lock className="w-4 h-4" />
          </div>
          <input 
            type={showPassword ? "text" : "password"} 
            className="w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-900 placeholder-slate-400" 
            placeholder="••••••••••••" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            required 
            disabled={loading}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 mt-2">
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-[13px] font-bold leading-relaxed flex items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-300">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button 
          type="submit" 
          disabled={loading} 
          className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl text-sm transition-all duration-300 flex items-center justify-center gap-2 group disabled:opacity-50 shadow-xl shadow-blue-600/20 active:scale-[0.98]"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              Sign in to Infino
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </>
          )}
        </button>

        <div className="text-center pt-2 space-y-3">
           <p className="text-sm text-slate-500 font-medium tracking-tight">
             Don't have an account? <button type="button" onClick={onSignup} className="text-blue-600 hover:text-blue-800 font-bold transition-colors">Sign up</button>
           </p>
           <div className="flex justify-center">
             <a 
               href="/legal" 
               target="_blank" 
               rel="noopener noreferrer"
               className="text-[11px] text-slate-500 hover:text-blue-600 transition-colors font-medium"
             >
               Privacy Policy
             </a>
           </div>
        </div>
      </div>
    </form>
  );
};
