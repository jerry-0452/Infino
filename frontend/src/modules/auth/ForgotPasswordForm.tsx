import { useState } from 'react';
import { forgotPassword } from '../../services/auth.service';
import { Mail, Loader2, ArrowRight, ArrowLeft } from 'lucide-react';

export const ForgotPasswordForm = ({ onBack }: { onBack: () => void }) => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err: any) {
      setError(err.message || 'Failed to send reset link');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="text-center flex flex-col items-center justify-center py-6">
        <div className="h-14 w-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-6">
          <svg className="w-7 h-7 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-xl font-bold tracking-tight text-slate-900 mb-2">Check your inbox</h3>
        <p className="text-sm text-slate-500 mb-8 max-w-[280px]">We've sent a password reset link to <br/><span className="font-semibold text-slate-800">{email}</span></p>
        <button 
          onClick={onBack} 
          className="w-full py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-2xl text-sm transition-all duration-300 border border-slate-200 flex items-center justify-center gap-2 group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to login
        </button>

        <div className="mt-6 pt-4 border-t border-slate-100 text-center w-full">
          <p className="text-sm text-slate-500 font-medium">
            Remembered your password? <button type="button" onClick={onBack} className="text-blue-600 hover:text-blue-800 font-bold transition-colors">Sign in</button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 pt-2">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-medium flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
          {error}
        </div>
      )}
      
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-600 ml-1">Business Email</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
            <Mail className="w-4 h-4" />
          </div>
          <input 
            type="email" 
            className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-900 placeholder-slate-400" 
            placeholder="you@company.com" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            required 
            disabled={loading}
          />
        </div>
      </div>

      <button 
        type="submit" 
        disabled={loading} 
        className="w-full mt-2 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl text-sm transition-all duration-300 flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-blue-600/25"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <>
            Send Reset Link
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </>
        )}
      </button>

      <div className="mt-4 pt-4 border-t border-slate-100 text-center">
        <p className="text-sm text-slate-500 font-medium">
          Remembered your password? <button type="button" onClick={onBack} className="text-blue-600 hover:text-blue-800 font-bold transition-colors">Sign in</button>
        </p>
      </div>
    </form>
  );
};
