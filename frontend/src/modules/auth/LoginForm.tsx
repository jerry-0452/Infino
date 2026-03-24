import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { loginUser, googleLogin } from '../../services/auth.service';
import { Mail, Lock, Loader2, ArrowRight, AlertCircle } from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';

export const LoginForm = ({ onForgot }: { onForgot: () => void }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useAuthStore(state => state.login);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res: any = await loginUser({ email, password });
      if (res.success) {
        const userData = { ...res.data.user, _id: res.data.user.userId || res.data.user._id };
        login(userData, res.data.token);
        navigate('/');
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const isGoogleConfigured = googleClientId && !googleClientId.includes('your-google');

  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setLoading(true);
      setError('');
      try {
        const res: any = await googleLogin(tokenResponse.access_token);
        if (res.success) {
          const userData = { ...res.data.user, _id: res.data.user.userId || res.data.user._id };
          login(userData, res.data.token);
          navigate('/');
        }
      } catch (err: any) {
        setError(err.message || 'Google sign-in failed. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    onError: (error) => {
      console.error('Google OAuth Error:', error);
      setError('Google sign-in is currently unavailable. Please use email & password to sign in.');
    },
  });

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-[13px] leading-relaxed flex items-start gap-3 animate-in slide-in-from-top-2 duration-300">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
      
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
            type="password" 
            className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-900 placeholder-slate-400" 
            placeholder="••••••••••••" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            required 
            disabled={loading}
          />
        </div>
      </div>

      <button 
        type="submit" 
        disabled={loading} 
        className="w-full mt-2 py-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl text-sm transition-all duration-300 flex items-center justify-center gap-2 group disabled:opacity-50 shadow-lg shadow-blue-600/25"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <>
            Sign in to Infino
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </>
        )}
      </button>

      <div className="mt-2 flex items-center justify-center gap-4">
         <div className="h-px flex-1 bg-slate-200" />
         <span className="text-[11px] text-slate-400 font-medium">or</span>
         <div className="h-px flex-1 bg-slate-200" />
      </div>

      <button
        type="button"
        onClick={() => {
          if (!isGoogleConfigured) {
            setError('Google sign-in is not configured yet. Please use email & password.');
            return;
          }
          handleGoogleLogin();
        }}
        disabled={loading}
        className="w-full py-4 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-2xl text-sm transition-all duration-300 border border-slate-200 flex items-center justify-center gap-3 disabled:opacity-50 shadow-sm"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
        </svg>
        Continue with Google
      </button>
    </form>
  );
};
