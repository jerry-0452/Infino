import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { ArrowRight, ChevronRight, Zap, Shield, BarChart3, Users2, Rocket, Globe } from 'lucide-react';

const Nav = () => (
  <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4 md:px-12 backdrop-blur-md bg-white/5 border-b border-white/10">
    <Logo size="md" dark={true} id="landing-nav" />
    <div className="hidden md:flex items-center gap-8">
      {/* Header Links Removed - Moved to Footer Only */}
    </div>
    <div className="flex items-center gap-4">
      <Link to="/login" className="text-sm font-semibold text-white px-5 py-2.5 rounded-full hover:bg-white/10 transition-all border border-white/20">
        Login
      </Link>
      <Link to="/signup" className="text-sm font-bold bg-blue-600 text-white px-6 py-2.5 rounded-full hover:bg-blue-500 hover:shadow-lg hover:shadow-blue-500/30 transition-all flex items-center gap-2 group">
        Get Started
        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
  </nav>
);

const FeatureCard = ({ icon: Icon, title, description, delay }: any) => (
  <div 
    className="group relative p-8 rounded-[2rem] border border-white/10 bg-white/5 backdrop-blur-xl hover:bg-white/10 transition-all duration-500 overflow-hidden [perspective:1000px]"
    style={{ animation: `fade-up 0.8s ease-out ${delay}s both` }}
  >
    <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
    <div className="relative z-10 transition-transform duration-500 group-hover:[transform:rotateX(5deg)_rotateY(-5deg)_translateZ(20px)]">
      <div className="w-12 h-12 rounded-2xl bg-blue-500/20 flex items-center justify-center text-blue-400 mb-6 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-xl font-bold text-white mb-3 tracking-tight">{title}</h3>
      <p className="text-slate-400 text-sm leading-relaxed font-medium">{description}</p>
    </div>
  </div>
);

export default function LandingPage() {
  const scrollToFeatures = () => {
    document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#020617] text-white selection:bg-blue-500/30 overflow-x-hidden font-inter">
      {/* 3D Background Elements */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[10%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-blue-600/10 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[10%] right-[-10%] w-[40vw] h-[40vw] rounded-full bg-indigo-600/10 blur-[100px] animate-pulse delay-1000" />
        
        {/* The 3D Rendered Asset */}
        <div className="absolute top-[15%] right-[5%] w-[45vw] h-[45vw] opacity-40 mix-blend-screen animate-float">
            <img src="/assets/landing-bg.png" alt="3D Abstract" className="w-full h-full object-contain scale-125" />
        </div>

        {/* Floating Grid Lines */}
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 contrast-150" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />
      </div>

      <Nav />

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="relative min-h-screen flex flex-col items-center justify-center pt-20 pb-20 px-6 text-center">
          <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full border border-blue-500/30 bg-blue-500/5 text-blue-400 text-[11px] font-black uppercase tracking-[0.2em] mb-10 animate-in fade-in slide-in-from-top-4">
            <Zap className="w-3 h-3 fill-current" />
            Next Generation Workspace
          </div>
          
          <h1 className="text-5xl md:text-8xl font-black tracking-tight leading-[0.95] mb-8 max-w-5xl [text-wrap:balance] animate-in fade-in slide-in-from-bottom-8 duration-700">
            Design your team's <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-emerald-400 bg-clip-text text-transparent">execution velocity.</span>
          </h1>
          
          <p className="text-lg md:text-xl text-slate-400 font-medium max-w-2xl mb-12 leading-relaxed animate-in fade-in slide-in-from-bottom-6 duration-1000 delay-200">
            Infino is the intelligent workspace that unifies project management, team collaboration, and real-time analytics in one stunning 3D optimized experience.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 animate-in fade-in slide-in-from-bottom-4 duration-1200 delay-400">
             <Link to="/signup" className="px-10 py-5 bg-white text-black font-black rounded-2xl hover:scale-105 active:scale-95 transition-all shadow-[0_0_40px_-5px_rgba(255,255,255,0.4)] flex items-center gap-3 group">
                Initialize Nexus
                <Rocket className="w-5 h-5 group-hover:-translate-y-1 group-hover:translate-x-1 transition-transform" />
             </Link>
          </div>

          {/* Social Proof */}
          <div className="mt-24 pt-12 border-t border-white/5 w-full max-w-4xl animate-in fade-in duration-1000 delay-700">
             <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 mb-8">Trusted by hyper-growth operatives at</p>
             <div className="flex flex-wrap justify-center items-center gap-x-16 gap-y-8 opacity-40 grayscale group hover:grayscale-0 transition-all duration-500">
                {['Linear', 'Vercel', 'Stripe', 'Figma', 'Solana'].map(name => (
                  <span key={name} className="text-xl font-black italic tracking-tighter text-white hover:text-blue-400 transition-colors cursor-default">{name}.</span>
                ))}
             </div>
          </div>
        </section>

        {/* Features Bento Grid */}
        <section id="features" className="py-32 px-6 md:px-12 max-w-7xl mx-auto min-h-screen flex flex-col justify-center">
          <div className="text-center mb-20 space-y-4">
            <h2 className="text-xs font-black text-blue-500 uppercase tracking-widest">Capabilities</h2>
            <p className="text-4xl md:text-5xl font-black tracking-tight">Built for modern velocity.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard 
              icon={Zap} 
              title="Real-time Synchronization" 
              description="Proprietary sync engine ensures every ticket update and message is distributed in under 50ms across your global team."
              delay={0.1}
            />
            <FeatureCard 
              icon={Shield} 
              title="End-to-End Encryption" 
              description="Your data is your own. Private keys never leave your device, ensuring total privacy for mission-critical project chat."
              delay={0.2}
            />
            <FeatureCard 
              icon={BarChart3} 
              title="Intelligent Analytics" 
              description="Visualize team performance with 3D charts and predictive velocity modeling based on historical execution data."
              delay={0.3}
            />
            <FeatureCard 
              icon={Users2} 
              title="Team Collaboration" 
              description="Contextual chat and RTC video calling built directly into every project board. No more context switching."
              delay={0.4}
            />
            <FeatureCard 
              icon={Globe} 
              title="Global Distribution" 
              description="Manage multiple organizations and sub-teams through a unified mission control interface designed for scale."
              delay={0.5}
            />
            <FeatureCard 
              icon={Rocket} 
              title="Automated Sprints" 
              description="Auto-planning engines that manage backlogs, sprint cycles, and resource allocation with zero manual overhead."
              delay={0.6}
            />
          </div>
        </section>

        {/* 3D Visual Section */}
        <section className="py-32 relative overflow-hidden min-h-screen flex items-center">
           <div className="absolute inset-0 bg-blue-600/5 [mask-image:radial-gradient(50%_50%_at_50%_50%,#000_20%,transparent_100%)]" />
           <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center gap-20">
              <div className="w-full md:w-1/2 space-y-8">
                 <div className="w-12 h-1 h-1 rounded-full bg-blue-500" />
                 <h2 className="text-4xl md:text-6xl font-black leading-tight tracking-tight">
                    Experience data in <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-emerald-400">high definition.</span>
                 </h2>
                 <p className="text-lg text-slate-400 font-medium leading-relaxed">
                    Static boards are a relic of the past. Infino's 3D-accelerated interface allows you to fly through complex project architectures and identify bottlenecks before they impact your timeline.
                 </p>
                 <ul className="space-y-4">
                    {['Hardware accelerated 3D UI', 'Intuitive spatial navigation', 'Real-time telemetry and logging'].map(feat => (
                      <li key={feat} className="flex items-center gap-3 text-sm font-bold text-slate-300">
                         <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30">
                            <ChevronRight className="w-3 h-3 text-emerald-400" />
                         </div>
                         {feat}
                      </li>
                    ))}
                 </ul>
              </div>
              <div className="w-full md:w-1/2 relative group">
                  <div className="absolute -inset-4 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-[3rem] blur-2xl opacity-20 group-hover:opacity-40 transition-opacity duration-1000" />
                  <div className="relative rounded-[2.5rem] border border-white/20 bg-slate-900/50 backdrop-blur-3xl p-4 overflow-hidden aspect-video shadow-2xl flex items-center justify-center group-hover:scale-[1.02] transition-transform duration-700">
                     <img src="/assets/landing-bg.png" alt="3D Feature Visualization" className="w-[80%] h-[80%] object-contain animate-float" />
                  </div>
              </div>
           </div>
        </section>

        {/* CTA Footer */}
        <section className="py-32 px-6 text-center relative overflow-hidden min-h-[70vh] flex flex-col justify-center">
           <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[150%] h-[150%] rounded-[100%] bg-blue-600/10 blur-[120px] -translate-y-1/2" />
           <div className="relative z-10 max-w-4xl mx-auto space-y-10">
              <h2 className="text-4xl md:text-7xl font-black tracking-tight">Ready to initialize?</h2>
              <p className="text-slate-400 font-medium text-lg">Join the elite engineering teams and product leaders who have already chosen the future of work.</p>
              <div className="flex justify-center flex-wrap gap-4 pt-6">
                <Link to="/signup" className="px-12 py-6 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-3xl hover:scale-105 active:scale-95 transition-all shadow-xl shadow-blue-600/30">
                  Deploy Infino Instance
                </Link>
              </div>
           </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/5 py-12 px-6">
        <div className="max-w-7xl mx-auto flex flex-col items-center gap-8 text-slate-500 text-xs font-bold uppercase tracking-widest">
           <Logo size="sm" dark={true} id="footer" />
           <div className="flex flex-wrap justify-center gap-12 mb-4">
              <button 
                onClick={scrollToFeatures}
                className="text-slate-500 text-xs font-bold uppercase tracking-widest hover:text-blue-400 transition-colors py-2 border-b border-transparent hover:border-blue-400 cursor-pointer"
              >
                Features
              </button>
              <a href="mailto:support@getinfino.online" className="text-slate-500 text-xs font-bold uppercase tracking-widest hover:text-blue-400 transition-colors py-2 border-b border-transparent hover:border-blue-400">
                Contact
              </a>
              <Link to="/legal" target="_blank" rel="noopener noreferrer" className="text-slate-500 text-xs font-bold uppercase tracking-widest hover:text-blue-400 transition-colors py-2 border-b border-transparent hover:border-blue-400">
                Privacy
              </Link>
           </div>
           <p>© {new Date().getFullYear()} Infino Systems.</p>
        </div>
      </footer>

      <style>{`
        @keyframes fade-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-30px) rotate(2deg); }
        }
        .animate-float {
          animation: float 10s ease-in-out infinite;
        }
        .animate-in {
          animation-fill-mode: both;
        }
        .fade-in { animation: fade-in 1.2s ease-out; }
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </div>
  );
}
