import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LoginForm } from '../modules/auth/LoginForm';
import { SignupForm } from '../modules/auth/SignupForm';
import { ForgotPasswordForm } from '../modules/auth/ForgotPasswordForm';
import { Logo } from '../components/Logo';

type View = 'login' | 'signup' | 'forgot';

export default function AuthPage() {
  const [view, setView] = useState<View>('login');

  return (
    <div className="min-h-screen w-full flex bg-white text-slate-900 overflow-hidden selection:bg-blue-500/20">
      {/* Left: Branding Panel */}
      <div className="hidden lg:flex w-1/2 relative flex-col justify-between p-12 overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800">
         <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 z-0" />
         <div className="absolute top-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-white/5 blur-[100px]" />
         <div className="absolute bottom-[-20%] left-[-10%] w-[40vw] h-[40vw] rounded-full bg-blue-400/10 blur-[80px]" />
         
         <div className="relative z-10 w-32">
            <Logo size="xl" dark={true} />
         </div>

         <div className="relative z-10 max-w-lg space-y-6">
            <h1 className="text-5xl font-bold tracking-tight leading-[1.1] text-white">
              Elevate your team's execution workflow.
            </h1>
            <p className="text-lg text-blue-100/80 font-light leading-relaxed">
              Infino brings project management, team collaboration, and intelligent analytics into one beautiful workspace.
            </p>
         </div>

         <div className="relative z-10 flex items-center gap-4 text-sm text-blue-200/60 font-medium">
            <span>© {new Date().getFullYear()} Infino. Created by Abhinav Baliyan.</span>
            <span className="w-1.5 h-1.5 rounded-full bg-blue-300/40" />
            <span>All rights reserved.</span>
         </div>
      </div>

      {/* Right: Auth Forms */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative overflow-y-auto bg-slate-50">
         {/* Mobile Logo */}
         <div className="absolute top-8 left-8 lg:hidden">
            <Logo size="lg" />
         </div>

         <div className="w-full max-w-[520px] animate-in fade-in slide-in-from-bottom-4 duration-700 mt-12 lg:mt-0">
            <div className="bg-white border border-slate-200 rounded-3xl p-10 shadow-xl shadow-slate-200/50">
              <div className="mb-8 space-y-3">
                <h2 className="text-3xl font-black tracking-tight text-slate-900 translate-x-[-1px]">
                  {view === 'login' ? 'Welcome back' : view === 'signup' ? 'Create an account' : 'Reset password'}
                </h2>
                <p className="text-slate-500 text-sm font-medium">
                  {view === 'login' ? 'Enter your credentials to access your workspace.' : view === 'signup' ? 'Get started with Infino today. It takes less than a minute.' : 'Enter your email to receive a recovery link.'}
                </p>
              </div>

              {view === 'login' && <LoginForm onForgot={() => setView('forgot')} onSignup={() => setView('signup')} />}
              {view === 'signup' && <SignupForm onLogin={() => setView('login')} />}
              {view === 'forgot' && <ForgotPasswordForm onBack={() => setView('login')} />}
            </div>

            <div className="mt-8 text-center text-sm text-slate-500">
              {view === 'forgot' ? (
                <p>Remembered your password? <button onClick={() => setView('login')} className="text-blue-600 hover:text-blue-800 font-semibold transition-colors">Sign in</button></p>
              ) : (
                <p>
                  By joining, you agree to our{' '}
                  <Link to="/legal" className="text-slate-900 font-bold hover:text-blue-600 transition-colors">Privacy Policy</Link>
                  {' '}and{' '}
                  <Link to="/legal" className="text-slate-900 font-bold hover:text-blue-600 transition-colors">Terms</Link>.
                </p>
              )}
            </div>
         </div>
      </div>
    </div>
  );
}
