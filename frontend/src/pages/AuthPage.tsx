import { useState } from 'react';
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
            <Logo size="xl" dark={true} id="desktop" />
         </div>

         <div className="relative z-10 max-w-lg space-y-6">
            <h1 className="text-5xl font-bold tracking-tight leading-[1.1] text-white">
              Elevate your team's execution workflow.
            </h1>
            <p className="text-lg text-blue-100/80 font-light leading-relaxed">
              Infino brings project management, team collaboration, and intelligent analytics into one beautiful workspace.
            </p>
         </div>

         <div className="relative z-10 flex flex-wrap items-center gap-4 text-[10px] text-blue-100/40 font-bold uppercase tracking-widest">
            <div className="flex items-center gap-4">
              <span>© {new Date().getFullYear()} Infino. Created by Abhinav Baliyan.</span>
              <span className="w-1 h-1 rounded-full bg-blue-300/20" />
              <span>All rights reserved.</span>
            </div>
         </div>
      </div>

      {/* Right: Auth Forms */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative overflow-y-auto bg-slate-50">
         {/* Mobile Logo */}
         <div className="absolute top-12 left-0 right-0 flex justify-center lg:hidden">
            <div className="bg-white/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-200 shadow-sm">
               <Logo size="md" id="mobile" />
            </div>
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
                  Secure environment protected by 256-bit encryption.
                </p>
              )}
            </div>
         </div>
      </div>
    </div>
  );
}
