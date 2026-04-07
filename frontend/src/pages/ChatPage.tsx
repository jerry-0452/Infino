import React, { useState, useRef, useEffect } from 'react';
import { 
  Smile, 
  Image as ImageIcon, 
  Video, 
  Search, 
  AtSign, 
  Hash, 
  MessagesSquare, 
  ChevronLeft,
  Mail,
  Plus,
  Briefcase,
  ChevronDown,
  Reply,
  MoreHorizontal,
  Bell,
  Search as SearchIcon,
  Paperclip,
  Share2,
  Check,
  X
} from 'lucide-react';
import { useChat } from '../services/useChat';
import { useAuthStore } from '../store/authStore';
import { useProjectStore } from '../store/projectStore';
import { cn } from '../utils/cn';
import { CreateChatModal } from '../modules/chat/CreateChatModal';
import { Sidebar as MainSidebar } from '../modules/dashboard/Sidebar';

export default function ChatPage() {
  const { user, currentOrg } = useAuthStore();
  const { projects } = useProjectStore();
  const [selectedChat, setSelectedChat] = useState<any>(null);
  const [isCreateModalOpen, setCreateModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'All' | 'Direct' | 'Groups'>('All');
  
  const [isProjectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  
  const { 
    messages, 
    chats, 
    loading, 
    typingUsers,
    sendMessage, 
    fetchChats,
    handleKeyPress 
  } = useChat(selectedChat?._id);
  
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<any>(null);
  const [showMentionUI, setShowMentionUI] = useState<'NONE' | 'USER' | 'TICKET'>('NONE');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const organizationName = (currentOrg as any)?.name || 'Nexus Hub';

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProjectDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputText(val);
    handleKeyPress();

    const lastChar = val.slice(-1);
    if (lastChar === '@') setShowMentionUI('USER');
    else if (lastChar === '#') setShowMentionUI('TICKET');
    else if (val.endsWith(' ') || val === '') setShowMentionUI('NONE');
  };

  const handleSend = () => {
    if (!inputText.trim()) return;
    sendMessage(selectedChat._id, inputText, 'TEXT', { replyTo: replyTo?._id });
    setInputText('');
    setReplyTo(null);
    setShowMentionUI('NONE');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'IMAGE' | 'VIDEO' | 'FILE') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("Transmission exceeds 5MB limit Protocol.");
      return;
    }
    const mockUrl = URL.createObjectURL(file);
    sendMessage(selectedChat._id, file.name, type === 'FILE' ? 'FILE' : type, { mediaUrl: mockUrl, fileSize: file.size });
  };

  const selectedProjectName = selectedProjectId === 'all' || !projects.length ? 'All Projects' : projects.find((p: any) => p._id === selectedProjectId)?.name || 'All Projects';

  const filteredChats = chats.filter(c => {
    const matchesTab = activeTab === 'All' || (activeTab === 'Direct' && c.type === 'DIRECT') || (activeTab === 'Groups' && c.type === 'GROUP');
    const matchesProject = selectedProjectId === 'all' || c.projectId === selectedProjectId;
    return matchesTab && matchesProject;
  });

  return (
    <div className="flex h-screen bg-[#0d0e12] overflow-hidden font-inter text-[#e2e8f0]">
      <MainSidebar />

      <main className="flex-1 flex overflow-hidden min-w-0">
        
        {/* Sidebar */}
        <div className={cn(
          "w-[340px] flex flex-col bg-[#171821] shrink-0 border-r border-white/5",
          selectedChat ? "hidden md:flex" : "flex"
        )}>
          {/* Top Search Area */}
          <div className="pt-6 px-4 space-y-4">
            <div className="relative group px-1">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-blue-500 transition-colors" />
              <input 
                placeholder="Search..." 
                className="w-full h-11 pl-12 pr-4 bg-[#0d0e12] border border-white/10 rounded-2xl text-[13px] placeholder:text-gray-700 outline-none focus:border-blue-500/20 transition-all text-white font-medium shadow-inner"
              />
            </div>
            
            {/* Nav Tabs - Extremely Slim like screenshot */}
            <div className="flex items-center gap-2 px-1">
               <div className="flex-1 flex items-center p-1 bg-[#1e1f2b] rounded-xl border border-white/5 shadow-inner h-11 transition-all">
                  {['All', 'Direct', 'Groups'].map(tab => (
                    <button 
                      key={tab}
                      onClick={() => setActiveTab(tab as any)}
                      className={cn(
                        "flex-1 h-full text-[10px] font-black uppercase tracking-[0.1em] rounded-[10px] transition-all",
                        activeTab === tab ? "bg-[#3e76f5] text-white shadow-[0_4px_15px_rgba(62,118,245,0.4)]" : "text-gray-700 hover:text-gray-400"
                      )}
                    >
                      {tab}
                    </button>
                  ))}
               </div>
               <button className="h-11 px-3 bg-[#1e1f2b] rounded-[14px] text-gray-500 hover:text-white border border-white/5 transition-all active:scale-95 shadow-inner">
                  <ChevronDown className="w-4 h-4" />
               </button>
            </div>

            {/* Project Filter - Matches user's exact logical grouping from their first prompt */}
            <div className="mt-8 px-1">
               <div className="flex items-center justify-between mb-4 px-4 group">
                  <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-700 group-hover:text-blue-500/60 transition-colors">Projects</h4>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-800" />
               </div>
               
               <div className="relative" ref={dropdownRef}>
                  <button 
                    onClick={() => setProjectDropdownOpen(!isProjectDropdownOpen)}
                    className="w-full flex items-center justify-between px-4 h-[48px] bg-[#1e1f2b] border border-white/5 rounded-2xl hover:bg-[#1e1f2b]/70 transition-all outline-none active:scale-[0.98] shadow-lg border border-white/10"
                  >
                     <div className="flex items-center gap-3">
                        <div className="w-8 h-8 flex items-center justify-center bg-blue-500/10 rounded-xl shrink-0"><Briefcase className="w-3.5 h-3.5 text-blue-500" /></div>
                        <span className="text-[13px] font-black text-white truncate max-w-[140px] uppercase tracking-tighter">{selectedProjectName}</span>
                     </div>
                     <ChevronDown className={cn("w-3.5 h-3.5 text-gray-600 transition-transform", isProjectDropdownOpen && "rotate-180")} />
                  </button>

                  {isProjectDropdownOpen && (
                     <div className="absolute top-[56px] left-0 right-0 bg-[#1e1f2b] border border-white/10 rounded-2xl shadow-[0_40px_80px_rgba(0,0,0,0.8)] overflow-hidden z-[60] animate-in fade-in slide-in-from-top-2">
                        <button 
                          onClick={() => { setSelectedProjectId('all'); setProjectDropdownOpen(false); }}
                          className={cn(
                           "w-full px-5 py-3.5 text-left text-[11px] font-black uppercase tracking-[0.15em] hover:bg-blue-500/5 transition-all outline-none",
                           selectedProjectId === 'all' ? "text-blue-500 bg-blue-500/5 shadow-inner" : "text-gray-400"
                          )}
                        >
                          All Projects
                        </button>
                        <div className="max-h-60 overflow-y-auto custom-scrollbar border-t border-white/5">
                           {projects.map((p: any) => (
                              <button 
                                key={p._id}
                                onClick={() => { setSelectedProjectId(p._id); setProjectDropdownOpen(false); }}
                                className={cn(
                                  "w-full px-5 py-3.5 text-left text-[11px] font-black uppercase tracking-[0.15em] hover:bg-blue-500/5 transition-all outline-none border-b border-white/5 last:border-0",
                                  selectedProjectId === p._id ? "text-blue-500 bg-blue-500/5" : "text-gray-400"
                                )}
                              >
                                {p.name}
                              </button>
                           ))}
                        </div>
                     </div>
                  )}
               </div>
            </div>
          </div>

          {/* List Sections */}
          <div className="flex-1 overflow-y-auto custom-scrollbar px-1 pb-4 pt-4">
            <ChatSection title="Direct Messages">
               <div className="px-2 space-y-0.5">
                  {filteredChats.filter(c => c.type === 'DIRECT').map(chat => (
                     <ChatListItem key={chat._id} chat={chat} orgName={organizationName} isSelected={selectedChat?._id === chat._id} onClick={() => setSelectedChat(chat)} user={user} />
                  ))}
               </div>
            </ChatSection>

            <ChatSection title="Groups" canAdd onClickAdd={() => setCreateModalOpen(true)}>
               <div className="px-2 space-y-0.5">
                  {filteredChats.filter(c => c.type === 'GROUP').map(chat => (
                     <ChatListItem key={chat._id} chat={chat} orgName={organizationName} isSelected={selectedChat?._id === chat._id} onClick={() => setSelectedChat(chat)} user={user} />
                  ))}
               </div>
            </ChatSection>
          </div>
        </div>

        {/* Main Chat Window */}
        <div className={cn(
          "flex-1 flex flex-col bg-[#0d0e12] relative",
          !selectedChat && "hidden md:flex items-center justify-center bg-[radial-gradient(circle_at_center,_#1e1f2b_0%,_#0d0e12_100%)]"
        )}>
          {selectedChat ? (
            <>
              {/* Header */}
              <div className="h-[76px] border-b border-white/5 flex items-center justify-between px-8 bg-[#171821] shrink-0 z-20 shadow-2xl">
                <div className="flex items-center gap-4">
                  <button onClick={() => setSelectedChat(null)} className="md:hidden p-2 -ml-2 text-gray-500">
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <div className="w-11 h-11 rounded-xl overflow-hidden border border-white/10 shadow-2xl relative group">
                     <img src={selectedChat.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${selectedChat.name}`} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="cursor-pointer group">
                    <h2 className="text-[16px] font-black text-white flex items-center gap-2 tracking-tight group-hover:text-blue-400 transition-colors">
                       {selectedChat.name}
                       <ChevronDown className="w-4.5 h-4.5 text-gray-600" />
                    </h2>
                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest flex items-center gap-2 mt-0.5">
                       <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.6)]" /> 
                       {organizationName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                   <button onClick={() => setCreateModalOpen(true)} className="flex items-center gap-2.5 px-6 h-[44px] bg-[#1e1f2b] hover:bg-white/5 border border-white/10 rounded-[14px] text-[11px] font-black tracking-[0.15em] uppercase text-white transition-all shadow-lg active:scale-95 shadow-blue-500/10">
                      <Plus className="w-4.5 h-4.5 text-blue-500" /> New Link
                   </button>
                   
                   <div className="flex items-center gap-1.5 bg-[#1e1f2b]/60 p-1.5 rounded-[16px] border border-white/5">
                      {[SearchIcon, Bell, Reply, Mail].map((Icon, idx) => (
                         <button key={idx} className="p-2 text-gray-600 hover:text-white hover:bg-white/10 rounded-xl transition-all active:scale-95">
                            <Icon className="w-4.5 h-4.5" />
                         </button>
                      ))}
                   </div>
                </div>
              </div>

              {/* Chat Body */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-8 space-y-8 flex flex-col-reverse bg-[#0d0e12]">
                <div ref={messagesEndRef} />
                {messages.map((m) => {
                  const isMe = m.senderId === user?._id;
                  return (
                    <div key={m._id || m.tempId} className={cn("flex gap-4 max-w-[85%]", isMe ? "ml-auto flex-row-reverse" : "mr-auto")}>
                      <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-white/10 bg-[#171821]">
                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${m.senderName}`} alt="" className="w-full h-full object-cover" />
                      </div>
                      <div className={cn("flex flex-col gap-2", isMe ? "items-end" : "items-start")}>
                         <div className={cn("flex items-center gap-3 px-1", isMe ? "flex-row-reverse" : "")}>
                            <span className="text-[13px] font-bold text-white tracking-tight">{m.senderName}</span>
                            <span className="text-[10px] text-gray-600 font-bold uppercase tracking-widest">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                         </div>
                         <div className={cn(
                            "group relative px-5 py-3.5 rounded-2xl text-[13.5px] font-medium leading-[1.7] transition-all",
                            isMe ? "bg-[#3e76f5] text-white rounded-tr-none shadow-lg" : "bg-[#171821] text-[#b4b4c7] border border-white/5 rounded-tl-none shadow-xl"
                         )}>
                            <p className="whitespace-pre-wrap">
                               {m.message.split(' ').map((word: string, i: number) => (
                                  word.startsWith('@') ? <span key={i} className="text-blue-300 font-bold bg-blue-500/20 px-1 rounded-md mr-1">{word} </span> : word + ' '
                               ))}
                            </p>
                            
                            {/* Hover Actions */}
                            <div className={cn(
                               "absolute top-0 opacity-0 group-hover:opacity-100 transition-all flex items-center gap-1 p-1 bg-[#1e1f2b] border border-white/10 rounded-xl shadow-2xl -translate-y-1/2",
                               isMe ? "right-full mr-4" : "left-full ml-4"
                            )}>
                               <button onClick={() => setReplyTo(m)} className="p-2 text-gray-500 hover:text-blue-500 rounded-lg"><Reply className="w-4 h-4" /></button>
                               <button className="p-2 text-gray-600 hover:text-white rounded-lg"><MoreHorizontal className="w-4 h-4" /></button>
                            </div>
                         </div>
                      </div>
                    </div>
                  );
                })}

                {/* Typing Indicator */}
                {typingUsers.length > 0 && (
                  <div className="flex items-center gap-3 pl-14 py-4 animate-in fade-in slide-in-from-left-2 duration-300">
                     <p className="text-[12px] font-bold text-gray-700 flex items-center gap-3">
                        <span className="flex gap-1">
                           <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                           <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                           <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </span>
                        Establishment in progress..
                     </p>
                  </div>
                )}
                
                {loading && (
                   <div className="flex justify-center py-4">
                      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                   </div>
                )}
              </div>

              {/* Input Area */}
              <div className="p-8 bg-[#0d0e12] shrink-0 border-t border-white/5">
                 <div className="bg-[#171821] rounded-[24px] border border-white/10 shadow-2xl relative overflow-hidden focus-within:border-blue-500/30 transition-all">
                    {/* Mention Overlay */}
                    {showMentionUI !== 'NONE' && (
                       <div className="absolute bottom-full left-4 mb-4 w-72 bg-[#1e1f2b] border border-blue-500/20 rounded-[20px] shadow-2xl p-2 animate-in slide-in-from-bottom-2 duration-300">
                          <div className="flex items-center gap-3 p-3 hover:bg-blue-500/10 rounded-xl cursor-pointer transition-all group">
                             <div className="w-9 h-9 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-500 font-black shadow-lg">A</div>
                             <div className="flex-1 min-w-0">
                                <p className="text-[13px] font-black text-white group-hover:text-blue-400">Abhinav</p>
                                <p className="text-[10px] text-gray-700 font-bold uppercase tracking-widest leading-none">Squad Lead</p>
                             </div>
                             <Check className="w-4 h-4 text-blue-500 opacity-0 group-hover:opacity-100" />
                          </div>
                          <button onClick={() => setShowMentionUI('NONE')} className="absolute top-2 right-2 text-gray-600 hover:text-white"><X className="w-3 h-3" /></button>
                       </div>
                    )}
                    
                    {replyTo && (
                       <div className="mx-3 mt-3 p-4 bg-blue-500/5 border border-blue-500/20 rounded-[20px] flex items-center justify-between shadow-inner">
                          <div className="flex items-center gap-4">
                             <Reply className="w-4 h-4 text-blue-500" />
                             <div className="text-[13px]">
                                <p className="font-black text-blue-500 uppercase text-[10px] tracking-widest mb-0.5">{replyTo.senderName}</p>
                                <p className="text-gray-500 truncate max-w-lg font-medium italic opacity-70">"{replyTo.message}"</p>
                             </div>
                          </div>
                          <button onClick={() => setReplyTo(null)} className="p-2 hover:bg-white/5 rounded-xl text-gray-600"><X className="w-4.5 h-4.5" /></button>
                       </div>
                    )}

                    <textarea 
                       ref={inputRef}
                       value={inputText}
                       onChange={handleInputChange}
                       onKeyDown={e => {
                         if (e.key === 'Enter' && !e.shiftKey) {
                           e.preventDefault();
                           handleSend();
                         }
                       }}
                       placeholder="Establish mission transmission..."
                       className="w-full bg-transparent px-6 py-5 text-[14px] font-medium outline-none resize-none min-h-[60px] max-h-48 custom-scrollbar text-white placeholder:text-gray-800 placeholder:font-black placeholder:uppercase placeholder:tracking-[0.15em]"
                    />

                    <div className="px-5 pb-5 flex items-center justify-between">
                       <div className="flex items-center gap-1">
                          {[ImageIcon, Video, Paperclip, Smile, AtSign, Hash, Share2].map((Icon, idx) => (
                             <div key={idx} className="relative group">
                                <button className="p-2.5 text-gray-600 hover:text-blue-500 hover:bg-blue-500/10 rounded-xl transition-all active:scale-90">
                                   <Icon className="w-5 h-5" />
                                </button>
                                {Icon === ImageIcon && <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={e => handleFileUpload(e, 'IMAGE')} />}
                                {Icon === Video && <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="video/*" onChange={e => handleFileUpload(e, 'VIDEO')} />}
                             </div>
                          ))}
                       </div>

                       <div className="flex items-center gap-4">
                          <button onClick={() => { setInputText(''); setReplyTo(null); }} className="text-[12px] font-black uppercase tracking-[0.2em] text-gray-700 hover:text-white px-4 py-2 transition-all">Clear</button>
                          <button 
                             onClick={handleSend}
                             disabled={!inputText.trim()}
                             className="px-8 py-3 bg-[#3e76f5] hover:bg-[#3466d6] text-white rounded-[16px] text-[13px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all shadow-blue-500/30"
                          >
                             Send
                          </button>
                       </div>
                    </div>
                 </div>
              </div>
            </>
          ) : (
            <div className="text-center space-y-7 animate-in fade-in zoom-in-95 duration-700 px-8">
               <div className="w-20 h-20 bg-blue-500/5 rounded-[28px] flex items-center justify-center text-blue-500 mx-auto border border-blue-500/10 shadow-[0_20px_60px_rgba(59,130,246,0.15)] relative">
                  <MessagesSquare className="w-10 h-10" />
               </div>
               <div className="space-y-3">
                  <h3 className="text-2xl font-black uppercase tracking-[0.2em] text-white">Secure Link</h3>
                  <p className="text-[11px] text-gray-600 max-w-[280px] mx-auto font-black uppercase tracking-[0.2em] leading-relaxed opacity-60">
                    Establishing connection. Squad ready.
                  </p>
               </div>
               <button 
                  onClick={() => setCreateModalOpen(true)}
                  className="h-12 px-10 bg-[#3e76f5] hover:bg-blue-600 text-white rounded-[20px] text-[11px] font-black uppercase tracking-[0.25em] shadow-lg transition-all flex items-center gap-2.5 mx-auto active:scale-95"
               >
                  <Plus className="w-4 h-4" /> Start Link
               </button>
            </div>
          )}
        </div>
      </main>

      <CreateChatModal 
        isOpen={isCreateModalOpen} 
        onClose={() => setCreateModalOpen(false)} 
        onCreated={(chat) => {
          setSelectedChat(chat);
          fetchChats();
        }}
      />
    </div>
  );
}

function ChatSection({ title, children, canAdd, onClickAdd }: any) {
   return (
      <div className="mt-8 first:mt-2">
         <div className="flex items-center justify-between mb-4 px-5 group">
            <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-700/80 group-hover:text-blue-500/60 transition-colors uppercase tracking-[0.2em]">{title}</h4>
            {canAdd && <Plus className="w-4 h-4 text-gray-800 hover:text-blue-500 cursor-pointer transition-all active:rotate-90" onClick={(e) => { e.stopPropagation(); onClickAdd?.(); }} />}
         </div>
         <div className="space-y-0.5">{children}</div>
      </div>
   );
}

function ChatListItem({ chat, isSelected, onClick, user, orgName }: any) {
  return (
    <div 
      onClick={onClick}
      className={cn(
        "group px-4 py-4 rounded-[22px] flex items-center gap-4 cursor-pointer transition-all border border-transparent mb-1.5 relative overflow-hidden",
        isSelected ? "bg-[#1e1f3b] border-blue-500/20 shadow-[0_15px_40px_rgba(0,0,0,0.4)]" : "hover:bg-[#1e1f2b] active:scale-[0.98]"
      )}
    >
      <div className="w-13 h-13 rounded-2xl shrink-0 relative overflow-hidden border border-white/5 shadow-2xl bg-slate-900">
        <img src={chat.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${chat.name}`} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500" />
        <div className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#171821] flex items-center justify-center border-2 border-[#171821]">
           <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.8)]" />
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center mb-1.5">
          <h3 className="text-[14px] font-black text-white/95 truncate tracking-tight uppercase leading-none">{chat.name}</h3>
          <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">{chat.updatedAt ? new Date(chat.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '1:24 PM'}</span>
        </div>
        <div className="flex items-center gap-2">
           <p className="text-[11.5px] text-gray-600 font-bold truncate tracking-tight flex-1">
             {chat.type === 'GROUP' ? <span className="text-blue-500/60 uppercase text-[9px] mr-2 tracking-[0.1em]">{orgName}</span> : null}
             {chat.lastSender === user?._id && <span className="text-blue-400 mr-2">You:</span>}
             {chat.lastMessage || 'Establishing link..'}
           </p>
           {!isSelected && <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.8)]" />}
        </div>
      </div>
      {isSelected && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-12 bg-blue-500 rounded-r-full shadow-[0_0_20px_rgba(59,130,246,0.6)]" />}
    </div>
  );
}
