import { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { verifyEmail } from '../services/auth.service';
import { Logo } from '../components/Logo';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    const token = params.get('token');
    if (!token) { setStatus('error'); setMessage('No verification token found in the link.'); return; }

    processed.current = true;
    verifyEmail(token)
      .then(() => setStatus('success'))
      .catch((err: any) => { setStatus('error'); setMessage(err.message || 'Verification failed.'); });
  }, [params]);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-50 text-slate-900 p-6">

      <div className="w-full max-w-[440px]">
        <div className="flex justify-center mb-10">
          <Logo size="xl" />
        </div>

        <div className="bg-white border border-slate-200 rounded-3xl p-12 shadow-xl shadow-slate-200/50 text-center">
          {status === 'loading' && (
            <div className="py-10">
              <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-8">
                <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
              </div>
              <h2 className="text-2xl font-bold mb-3 tracking-tight text-slate-900">Verifying your email</h2>
              <p className="text-slate-500 text-sm">Please wait while we confirm your account...</p>
            </div>
          )}

          {status === 'success' && (
            <div className="py-2 animate-in fade-in zoom-in-95 duration-700">
              <div className="w-20 h-20 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center mx-auto mb-8">
                <CheckCircle2 className="w-10 h-10 text-emerald-500" />
              </div>
              <h2 className="text-2xl font-bold mb-3 tracking-tight text-emerald-600">
                Email Verified!
              </h2>
              <p className="text-slate-500 text-sm leading-relaxed mb-10">
                Your Infino account is now active. <br/> You can sign in to access your workspace.
              </p>
              <button 
                onClick={() => navigate('/login')} 
                className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl text-sm transition-all shadow-lg shadow-blue-600/25"
              >
                Sign In to Infino
              </button>
            </div>
          )}

          {status === 'error' && (
            <div className="py-2 animate-in fade-in zoom-in-95 duration-700">
              <div className="w-20 h-20 bg-red-50 border border-red-200 rounded-full flex items-center justify-center mx-auto mb-8">
                <XCircle className="w-10 h-10 text-red-500" />
              </div>
              <h2 className="text-2xl font-bold mb-3 tracking-tight text-red-600">
                Verification Failed
              </h2>
              <p className="text-slate-500 text-sm leading-relaxed mb-10">
                {message || 'The verification link has expired or is invalid.'} <br/> 
                Please try signing up again or contact support.
              </p>
              <button 
                onClick={() => navigate('/login')} 
                className="w-full py-4 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-semibold rounded-2xl text-sm transition-all"
              >
                Back to Sign In
              </button>
            </div>
          )}
        </div>
        
        <p className="mt-8 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Infino Inc. All rights reserved.
        </p>
      </div>
    </div>
  );
}
