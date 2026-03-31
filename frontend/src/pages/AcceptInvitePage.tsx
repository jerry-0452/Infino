import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { getInviteInfo, acceptInvite } from '../services/invite.service';
import { useAuthStore } from '../store/authStore';
import { Mail, Lock, Loader2, ArrowRight, ShieldCheck, AlertCircle, User, Eye, EyeOff, CheckCircle2, XCircle } from 'lucide-react';
import { Logo } from '../components/Logo';

export default function AcceptInvitePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { login, setOrg } = useAuthStore();
  const token = params.get('token') || '';

  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState({ score: 0, feedback: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(true);

  useEffect(() => {
    if (!token) { 
      setError('Invitation link is invalid or missing.'); 
      setValidating(false); 
      return; 
    }
    getInviteInfo(token)
      .then((res: any) => { 
        setEmail(res.data.email); 
        setValidating(false); 
      })
      .catch((err: any) => { 
        setError(err.message || 'This invitation link has expired or is no longer valid.'); 
        setValidating(false); 
      });
  }, [token]);

  const calculatePasswordStrength = (pwd: string) => {
    let score = 0;
    let feedback = '';

    if (pwd.length === 0) {
      return { score: 0, feedback: '' };
    }

    if (pwd.length < 8) {
      return { score: 1, feedback: 'Too short - use at least 8 characters' };
    }

    if (pwd.length >= 8) score++;
    if (pwd.length >= 12) score++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 2) {
      feedback = 'Weak - add uppercase, numbers, and special characters';
    } else if (score === 3) {
      feedback = 'Fair - consider adding more variety';
    } else if (score === 4) {
      feedback = 'Good - strong password';
    } else {
      feedback = 'Excellent - very strong password';
    }

    return { score, feedback };
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    setPasswordStrength(calculatePasswordStrength(value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const nameRegex = /^[A-Za-z\s]+$/;
    if (!firstName.trim() || !nameRegex.test(firstName)) { setError('First name must contain only letters.'); return; }
    if (!lastName.trim() || !nameRegex.test(lastName)) { setError('Last name must contain only letters.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (passwordStrength.score < 2) { setError('Please use a stronger password with uppercase, numbers, and special characters.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }

    setLoading(true);
    try {
      const res: any = await acceptInvite(token, { firstName: firstName.trim(), lastName: lastName.trim(), password });
      if (res.success) {
        setSuccess(true);
        login(res.data.token, res.data.user);
        setOrg(res.data.organization);
        setTimeout(() => navigate('/dashboard'), 2000);
      } else {
        setError(res.message || 'Failed to accept invitation.');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (validating) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        Validating invitation...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-[480px] space-y-8">
        <div className="flex flex-col items-center text-center space-y-3">
          <Logo size="lg" />
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Accept Invitation</h1>
            <p className="text-slate-500 text-sm">Set up your account to join the workspace</p>
          </div>
        </div>

        {success ? (
          <div className="bg-white border border-emerald-200 p-12 rounded-3xl shadow-xl text-center space-y-6 animate-in zoom-in-95 duration-700">
            <div className="w-20 h-20 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center mx-auto">
              <ShieldCheck className="w-10 h-10 text-emerald-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-900">Welcome to Infino!</h2>
              <p className="text-slate-500 text-sm">Your account is ready. Redirecting to workspace...</p>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 p-10 rounded-3xl shadow-xl shadow-slate-200/50 space-y-6">
            {error && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-xs font-medium flex items-start gap-3 animate-in slide-in-from-top-2 duration-300">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 ml-1">Email (pre-filled)</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="email" 
                    className="w-full pl-12 pr-4 py-3.5 bg-slate-100 border border-slate-200 rounded-2xl text-sm font-medium text-slate-500 cursor-not-allowed"
                    value={email} 
                    readOnly 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 ml-1">First Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-slate-400"
                      placeholder="John"
                      value={firstName}
                      onChange={e => { const v = e.target.value.replace(/[^A-Za-z\s]/g, ''); setFirstName(v); }}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 ml-1">Last Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-slate-400"
                      placeholder="Doe"
                      value={lastName}
                      onChange={e => { const v = e.target.value.replace(/[^A-Za-z\s]/g, ''); setLastName(v); }}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 ml-1">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type={showPassword ? "text" : "password"}
                      className="w-full pl-12 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-slate-400"
                      placeholder="Create a strong password (min 8 characters)"
                      value={password}
                      onChange={e => handlePasswordChange(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {password && (
                    <div className="ml-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div 
                            className={`h-full transition-all duration-300 ${
                              passwordStrength.score <= 2 ? 'bg-red-500' :
                              passwordStrength.score === 3 ? 'bg-amber-500' :
                              passwordStrength.score === 4 ? 'bg-blue-500' :
                              'bg-emerald-500'
                            }`}
                            style={{ width: `${(passwordStrength.score / 5) * 100}%` }}
                          />
                        </div>
                        {passwordStrength.score >= 4 ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ) : passwordStrength.score >= 2 ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-500" />
                        )}
                      </div>
                      <p className={`text-[10px] font-medium ${
                        passwordStrength.score <= 2 ? 'text-red-600' :
                        passwordStrength.score === 3 ? 'text-amber-600' :
                        passwordStrength.score === 4 ? 'text-blue-600' :
                        'text-emerald-600'
                      }`}>
                        {passwordStrength.feedback}
                      </p>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 ml-1">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type={showConfirmPassword ? "text" : "password"}
                      className="w-full pl-12 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-slate-400"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl text-sm transition-all shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 disabled:opacity-50 group"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                  <>
                    Accept & Join
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        <p className="text-center text-xs text-slate-400">
          Invitation links are valid for 48 hours. 
          <br/> © {new Date().getFullYear()} Infino Inc.
        </p>
      </div>
    </div>
  );
}
