import { useState, useMemo } from 'react';
import { registerUser } from '../../services/auth.service';
import { isBusinessEmail, getPasswordStrength, passwordRequirements } from '../../utils/validators';
import { Mail, Lock, User, Loader2, ArrowRight, Eye, EyeOff, Check, X } from 'lucide-react';

export const SignupForm = ({ onLogin }: { onLogin: () => void }) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const emailInvalid = useMemo(() => email.includes('@') && !isBusinessEmail(email), [email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    
    const nameRegex = /^[A-Za-z\s]+$/;
    if (!firstName.trim() || !nameRegex.test(firstName)) return setError('First name must contain only letters (no numbers or special characters).');
    if (!lastName.trim() || !nameRegex.test(lastName)) return setError('Last name must contain only letters (no numbers or special characters).');
    if (emailInvalid) return setError('Please use a business email address (e.g. you@company.com).');
    if (strength < 3) return; // Removed setError as requested, UI handles feedback below input

    setLoading(true);
    try {
      const res: any = await registerUser({ 
        firstName, 
        lastName, 
        email, 
        password
      });
      if (res.success) {
        setSuccess(true);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-4 text-center animate-in fade-in zoom-in-95 duration-700">
        <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mb-6 border border-emerald-200">
          <Mail className="w-10 h-10 text-emerald-500 animate-bounce" />
        </div>
        <h3 className="text-2xl font-bold text-slate-900 mb-3 tracking-tight">Verify your account</h3>
        <p className="text-slate-500 text-sm leading-relaxed mb-10 max-w-[320px]">
          An activation link has been sent to <br/>
          <span className="text-blue-600 font-semibold">{email}</span>. <br/>
          Please check your inbox to continue.
        </p>
        <button 
          onClick={onLogin} 
          className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl text-sm transition-all focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 outline-none shadow-lg shadow-blue-600/25"
        >
          Back to login
        </button>
      </div>
    );
  }

  const colors = ['bg-red-500', 'bg-orange-500', 'bg-amber-400', 'bg-emerald-400', 'bg-blue-500'];

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-medium flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
          {error}
        </div>
      )}
      
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-600 ml-1">First Name</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <User className="w-4 h-4" />
            </div>
            <input 
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-900 placeholder-slate-400" 
              placeholder="John" 
              value={firstName} 
              onChange={e => { const v = e.target.value.replace(/[^A-Za-z\s]/g, ''); setFirstName(v); }} 
              required 
              disabled={loading}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-600 ml-1">Last Name</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <User className="w-4 h-4" />
            </div>
            <input 
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-900 placeholder-slate-400" 
              placeholder="Doe" 
              value={lastName} 
              onChange={e => { const v = e.target.value.replace(/[^A-Za-z\s]/g, ''); setLastName(v); }} 
              required 
              disabled={loading}
            />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-600 ml-1">Work Email</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
            <Mail className="w-4 h-4" />
          </div>
          <input 
            type="email" 
            className={`w-full pl-11 pr-4 py-3 bg-slate-50 border rounded-2xl text-sm focus:outline-none focus:ring-2 transition-all text-slate-900 placeholder-slate-400 ${emailInvalid ? 'border-red-400 focus:ring-red-500/30' : 'border-slate-200 focus:ring-blue-500/30 focus:border-blue-500'}`}
            placeholder="you@company.com" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            required 
            disabled={loading}
          />
          {emailInvalid && (
            <span className="absolute -bottom-5 left-1 text-[10px] text-red-500 font-bold uppercase tracking-tight">Only business/organisation email is allowed</span>
          )}
        </div>
      </div>

      <div className="space-y-1.5 mt-1">
        <label className="text-xs font-semibold text-slate-600 ml-1">Password</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
            <Lock className="w-4 h-4" />
          </div>
          <input 
            type={showPassword ? "text" : "password"} 
            className="w-full pl-11 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-slate-900 placeholder-slate-400" 
            placeholder="••••••••••••" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            required 
            disabled={loading}
          />
          <button 
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        
        {password.length > 0 && (
          <div className="pt-2 px-1 space-y-2">
            <div className="flex flex-col gap-1.5 text-[10px] text-slate-500 font-medium">
              <div className={`flex items-center gap-1.5 transition-colors ${passwordRequirements.length(password) ? 'text-emerald-600' : ''}`}>
                {passwordRequirements.length(password) ? <Check className="w-3 h-3" /> : <X className="w-3 h-3 text-slate-300" />}
                At least 8 characters
              </div>
              <div className={`flex items-center gap-1.5 transition-colors ${passwordRequirements.uppercase(password) ? 'text-emerald-600' : ''}`}>
                {passwordRequirements.uppercase(password) ? <Check className="w-3 h-3" /> : <X className="w-3 h-3 text-slate-300" />}
                At least one uppercase letter
              </div>
              <div className={`flex items-center gap-1.5 transition-colors ${passwordRequirements.special(password) ? 'text-emerald-600' : ''}`}>
                {passwordRequirements.special(password) ? <Check className="w-3 h-3" /> : <X className="w-3 h-3 text-slate-300" />}
                At least one special character
              </div>
            </div>
            <div className="flex gap-1 h-1 w-full rounded-full overflow-hidden bg-slate-200 mt-2">
              {[1, 2, 3].map((idx) => (
                <div 
                  key={idx}
                  className={`h-full flex-1 transition-all duration-300 ${
                    idx <= strength ? colors[strength + 1] : 'bg-transparent'
                  }`}
                />
              ))}
            </div>
            <p className={`text-[10px] font-medium transition-colors ${strength === 3 ? 'text-emerald-600' : 'text-slate-400'}`}>
              {strength === 3 ? 'Strong password' : 'Meet all requirements'}
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4 mt-1">
        <button 
          type="submit" 
          className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl text-sm transition-all duration-300 flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-wait shadow-lg shadow-blue-600/25"
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              Create Account
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </>
          )}
        </button>

        <div className="text-center pt-1 space-y-3">
           <p className="text-xs text-slate-500 font-medium tracking-tight">
             Already have an account? <button type="button" onClick={onLogin} className="text-blue-600 hover:text-blue-800 font-bold transition-colors">Sign in</button>
           </p>
           <div className="flex justify-center">
             <a 
               href="/legal" 
               target="_blank" 
               rel="noopener noreferrer"
               className="text-[10px] text-slate-500 hover:text-blue-600 transition-colors font-medium"
             >
               Privacy Policy
             </a>
           </div>
        </div>
      </div>
    </form>
  );
};
