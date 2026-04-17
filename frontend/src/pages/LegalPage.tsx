import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Shield, 
  Lock, 
  Cpu, 
  AlertTriangle, 
  Copyright, 
  ShieldCheck,
  FileText,
  Server,
  EyeOff,
  Scale,
  MessageSquare,
  LifeBuoy,
  Cookie,
  Globe,
  Database,
  UserCheck,
  Zap
} from 'lucide-react';

const LegalPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#050507] text-gray-300 font-inter selection:bg-blue-500/30">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-blue-600/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-indigo-600/5 blur-[100px] rounded-full" />
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-6 py-16 lg:py-24">
        <div className="flex items-center justify-between mb-16">
          <button 
            onClick={() => navigate(-1)}
            className="flex items-center gap-3 text-gray-400 hover:text-white transition-all bg-white/5 hover:bg-white/10 px-5 py-2.5 rounded-2xl border border-white/5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-bold uppercase tracking-widest">Return</span>
          </button>
          <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-blue-500/10 border border-blue-500/20 rounded-full">
            <ShieldCheck className="w-4 h-4 text-blue-500" />
            <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">System Authenticated</span>
          </div>
        </div>

        <div className="text-center mb-24">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/5 border border-blue-500/10 text-blue-500 text-[10px] font-black uppercase tracking-[0.2em] mb-8">
            <Zap className="w-3 h-3" />
            Trust & Transparency Report
          </div>
          <h1 className="text-6xl md:text-7xl font-black text-white tracking-tighter mb-6 leading-none">
            Privacy <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-400">Policy.</span>
          </h1>
          <p className="text-gray-500 text-lg max-w-2xl mx-auto font-medium leading-relaxed">
            Everything you need to know about how Infino handles your workspace data, security protocols, and terms of service.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-3">
             <div className="sticky top-12 space-y-2">
                {[
                  { icon: FileText, label: 'Overview' },
                  { icon: Lock, label: 'Encryption' },
                  { icon: Database, label: 'Data Storage' },
                  { icon: Cpu, label: 'AI Policies' },
                  { icon: Scale, label: 'Legal Terms' },
                  { icon: LifeBuoy, label: 'Support' }
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 transition-colors cursor-pointer group">
                    <item.icon className="w-4 h-4 text-gray-600 group-hover:text-blue-500 transition-colors" />
                    <span className="text-xs font-bold text-gray-500 group-hover:text-white transition-colors uppercase tracking-widest">{item.label}</span>
                  </div>
                ))}
             </div>
          </div>

          <div className="lg:col-span-9 space-y-20">
            <section id="overview" className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/5">
                    <Globe className="w-6 h-6 text-white" />
                  </div>
                  <h2 className="text-3xl font-black text-white tracking-tight">01. Service Foundation</h2>
                </div>
                <div className="prose prose-invert max-w-none text-gray-400 leading-relaxed text-lg">
                  <p>
                    Infino is a proprietary project management ecosystem designed by <span className="text-white font-bold">Abhinav Baliyan</span>. We provide an integrated environment for agile development, ticket tracking, and real-time team communication. 
                  </p>
                  <p className="text-base text-gray-500">
                    By accessing or using the Infino platform, you signify your agreement to follow the protocols outlined in this document. Infino is engineered as a "Privacy-First" tool, meaning every feature is built to minimize data exposure while maximizing productivity.
                  </p>
                </div>
            </section>

            <section id="encryption" className="p-8 md:p-12 rounded-[48px] bg-gradient-to-br from-blue-600/10 to-transparent border border-blue-500/20 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
                  <Shield className="w-64 h-64 text-white" />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
                      <Lock className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-white uppercase tracking-tight">Zero-Knowledge Messaging</h2>
                      <div className="h-1 w-20 bg-blue-500 mt-1 rounded-full" />
                    </div>
                  </div>
                  <div className="space-y-6 text-gray-400 leading-relaxed">
                    <p className="text-xl text-white font-medium">
                      "We physically cannot read your messages."
                    </p>
                    <p>
                      Infino implements an industry-standard <span className="text-blue-400 font-bold uppercase text-xs tracking-widest">Double-Rachet inspired protocol</span> for all Direct and Group communications. Encryption keys are generated locally on your workstation using the browser's SubtleCrypto API.
                    </p>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="p-6 bg-black/40 rounded-3xl border border-white/5">
                         <h4 className="text-white font-bold mb-2 flex items-center gap-2">
                           <EyeOff className="w-4 h-4 text-blue-500" />
                           Visual Privacy
                         </h4>
                         <p className="text-sm">Even with database access, Infino administrators only see scrambled ciphertext and randomized IV vectors.</p>
                      </div>
                      <div className="p-6 bg-black/40 rounded-3xl border border-white/5">
                         <h4 className="text-white font-bold mb-2 flex items-center gap-2">
                           <Server className="w-4 h-4 text-blue-500" />
                           Key Storage
                         </h4>
                         <p className="text-sm">Your private master keys are NEVER transmitted to our servers. They are stored in your device's secure IndexedDB vault.</p>
                      </div>
                    </div>
                  </div>
                </div>
            </section>

            <section id="data-storage" className="space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/5 text-indigo-500">
                    <Database className="w-6 h-6" />
                  </div>
                  <h2 className="text-3xl font-black text-white tracking-tight">02. Data Processing Infrastructure</h2>
                </div>
                <div className="space-y-6 text-gray-400">
                   <p className="leading-relaxed">
                      While your message content is encrypted, Infino stores essential metadata to enable core functionality. This includes:
                   </p>
                   <div className="space-y-3">
                      {[
                        { title: 'User Profiles', desc: 'UID, display name, and avatar URLs for identity.', icon: UserCheck },
                        { title: 'Workspace Mapping', desc: 'Organization structures, project permissions, and task statuses.', icon: Database },
                        { title: 'System Logs', desc: 'Temporary connection handshakes via Socket.io for RTC signaling.', icon: Server },
                        { title: 'LocalStorage', desc: 'Session tokens and UI preferences (Theme, sidebar state).', icon: Zap }
                      ].map((item, id) => (
                        <div key={id} className="flex items-start gap-4 p-5 bg-white/[0.03] border border-white/5 rounded-2xl hover:bg-white/[0.05] transition-colors">
                           <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center shrink-0">
                               <item.icon className="w-4 h-4 text-blue-500" />
                           </div>
                           <div>
                             <span className="text-white font-bold block mb-1">{item.title}</span>
                             <span className="text-sm text-gray-500">{item.desc}</span>
                           </div>
                        </div>
                      ))}
                   </div>
                </div>
            </section>

            <section id="external" className="space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/5 text-pink-500">
                    <Cookie className="w-6 h-6" />
                  </div>
                  <h2 className="text-3xl font-black text-white tracking-tight">02.5. External Sub-processors</h2>
                </div>
                <div className="prose prose-invert max-w-none text-gray-400">
                   <p>
                     Infino utilizes minimal third-party integrations to provide a seamless user experience. We do not share your private data with these providers.
                   </p>
                   <ul className="list-none space-y-4 p-0">
                      <li className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
                         <span className="text-white font-bold">Dicebear / Gravatar</span>
                         <span className="text-[10px] text-gray-600 font-black uppercase tracking-widest">Avatar Rendering</span>
                      </li>
                      <li className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
                         <span className="text-white font-bold">Google Fonts</span>
                         <span className="text-[10px] text-gray-600 font-black uppercase tracking-widest">Typography</span>
                      </li>
                      <li className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
                         <span className="text-white font-bold">OpenAI / Gemini SDK</span>
                         <span className="text-[10px] text-gray-600 font-black uppercase tracking-widest">AI Hub</span>
                      </li>
                   </ul>
                </div>
            </section>

            <section id="ai-policies" className="space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/10 text-indigo-500">
                    <Cpu className="w-6 h-6" />
                  </div>
                  <h2 className="text-3xl font-black text-white tracking-tight">03. AI & Automation Terms</h2>
                </div>
                <div className="p-8 rounded-[40px] bg-indigo-600/5 border border-indigo-500/10 space-y-6">
                   <p className="text-gray-400">
                      Infino leverages AI for ticket generation, summary analysis, and task prioritization. Users must acknowledge that:
                   </p>
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <div className="text-xs font-black text-indigo-500 uppercase tracking-widest">Rate Limitation</div>
                        <p className="text-sm leading-relaxed">Accounts are strictly limited to <span className="text-white font-bold">10 AI-assisted operations every 24 hours</span>. This limit ensures system equilibrium.</p>
                      </div>
                      <div className="space-y-2">
                        <div className="text-xs font-black text-indigo-500 uppercase tracking-widest">Accuracy Disclaimer</div>
                        <p className="text-sm leading-relaxed">AI-generated ticket descriptions or summaries are <span className="text-white font-bold">Heuristic in nature</span> and may contain inaccuracies. Final verification is the user's responsibility.</p>
                      </div>
                   </div>
                </div>
            </section>

            <section id="legal-terms" className="space-y-8">
                 <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center border border-amber-500/10 text-amber-500">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <h2 className="text-3xl font-black text-white tracking-tight">04. Legal Protections</h2>
                </div>
                <div className="space-y-6 text-gray-400">
                  <p>
                    Infino is a software product owned and maintained by <span className="text-white">Abhinav Baliyan</span>. We provide this service on an "at-your-own-risk" basis.
                  </p>
                  <div className="p-8 bg-black border border-red-500/10 rounded-3xl space-y-4 shadow-2xl shadow-red-500/5">
                     <h4 className="text-white font-black uppercase text-xs tracking-widest flex items-center gap-2">
                       <Scale className="w-4 h-4 text-red-500" />
                       Limitation of Liability
                     </h4>
                     <p className="text-sm leading-relaxed text-gray-500">
                        UNDER NO CIRCUMSTANCES SHALL INFINO OR ITS DEVELOPERS BE LIABLE FOR ANY CONSEQUENTIAL, INDIRECT, SPECIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO DATA BREACHES, SERVICE INTERRUPTIONS, OR FINANCIAL LOSSES ARISING FROM THE USE OF THE PLATFORM. YOU AGREE TO INDEMNIFY INFINO AGAINST ANY CLAIMS ARISING FROM MALICIOUS USE OF THE SERVICE.
                     </p>
                  </div>
                  <div className="flex items-center gap-4 p-6 bg-pink-500/5 border border-pink-500/10 rounded-3xl">
                     <Copyright className="w-8 h-8 text-pink-500/30 shrink-0" />
                     <p className="text-xs text-gray-500">
                       The Infino source code, design elements, and brand assets are intellectual property of Abhinav Baliyan. ALL RIGHTS RESERVED. Unauthorized redistribution or modification is strictly prohibited.
                     </p>
                  </div>
                </div>
            </section>

            <section id="support" className="p-12 rounded-[48px] bg-white/[0.02] border border-white/5 text-center space-y-6">
                <div className="w-16 h-16 bg-blue-600/10 rounded-3xl flex items-center justify-center mx-auto mb-4">
                  <LifeBuoy className="w-8 h-8 text-blue-500" />
                </div>
                <h2 className="text-3xl font-black text-white mb-2 tracking-tight">Still have questions?</h2>
                <p className="text-gray-500 max-w-lg mx-auto leading-relaxed">
                  For inquiries regarding data deletion requests, business licensing, or security vulnerability reports, please contact our administrative team directly.
                </p>
                <div className="pt-6">
                  <a 
                    href="mailto:contact@infino.app" 
                    className="inline-flex items-center gap-3 px-8 py-4 bg-white text-black font-black uppercase tracking-widest rounded-2xl hover:bg-blue-500 hover:text-white transition-all transform hover:scale-105 active:scale-95"
                  >
                    <MessageSquare className="w-5 h-5" />
                    Connect with Abhinav
                  </a>
                </div>
            </section>
          </div>
        </div>

        <div className="mt-32 pt-16 border-t border-white/5 text-center">
           <div className="flex flex-wrap justify-center gap-4 md:gap-10 mb-12 opacity-40 hover:opacity-100 transition-opacity">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-500" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em]">P2P Verified</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-green-500" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em]">AES-256 GCM</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em]">DDoS Protected</span>
              </div>
           </div>
           
           <p className="text-gray-600 font-bold text-sm tracking-wide">
             © {new Date().getFullYear()} Infino Protocol. Hand-crafted with 🖤
           </p>
           <p className="text-[10px] font-black text-gray-700 uppercase tracking-[0.4em] mt-3">
             Designed by Abhinav Baliyan
           </p>
        </div>
      </div>
    </div>
  );
};

export default LegalPage;
