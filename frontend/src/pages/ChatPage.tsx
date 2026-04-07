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
  X,
  Users as UsersIcon,
  User
} from 'lucide-react';
import { useChat } from '../services/useChat';
import { useAuthStore } from '../store/authStore';
import { useProjectStore } from '../store/projectStore';
import { cn } from '../utils/cn';
import api from '../services/api';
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
  
  const [orgUsers, setOrgUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const organizationName = (currentOrg as any)?.name || 'Nexus Hub';

  useEffect(() => {
    const orgId = typeof currentOrg === 'string' ? currentOrg : (currentOrg as any)?._id;
    if (orgId) {
      api.get(`/organizations/${orgId}/users`).then((res: any) => {
        if (res.success) setOrgUsers(res.data.filter((u: any) => u._id !== user?._id));
      });
    }
  }, [currentOrg, user?._id]);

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

  const startDirectMessage = async (targetUserId: string) => {
    const existing = chats.find(c => c.type === 'DIRECT' && c.members.some((m: any) => m._id === targetUserId));
    if (existing) {
      setSelectedChat(existing);
      setUserSearch(''); // Clear search to show the chat
      return;
    }
    
    const orgId = typeof currentOrg === 'string' ? currentOrg : (currentOrg as any)?._id;
    try {
      const res: any = await api.post('/chats', {
        members: [user?._id, targetUserId],
        type: 'DIRECT'
      }, { params: { organizationId: orgId } });
      if (res.success) {
        await fetchChats();
        setSelectedChat(res.data);
        setUserSearch('');
      }
    } catch (err) {
      console.error('Failed to start chat', err);
    }
  };

  const selectedProjectName = selectedProjectId === 'all' || !projects.length ? 'All Projects' : projects.find((p: any) => p._id === selectedProjectId)?.name || 'All Projects';

  const filteredChats = chats.filter(c => {
    const matchesTab = activeTab === 'All' || (activeTab === 'Direct' && c.type === 'DIRECT') || (activeTab === 'Groups' && c.type === 'GROUP');
    const matchesProject = selectedProjectId === 'all' || c.projectId === selectedProjectId;
    return matchesTab && matchesProject;
  });

  const filteredUsers = orgUsers.filter(u => 
    `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-[#0d0e12] overflow-hidden font-inter text-[#e2e8f0]">
      <MainSidebar />

      <main className="flex-1 flex overflow-hidden min-w-0">
        
        {/* Sidebar */}
        <div className={cn(
          "w-[340px] flex flex-col bg-[#171821] shrink-0 border-r border-white/5 shadow-2xl",
          selectedChat ? "hidden md:flex" : "flex"
        )}>
          {/* Top Search Area */}
          <div className="pt-8 px-5 space-y-5">
            <div className="flex flex-col gap-1.5 mb-2">
               <h1 className="text-[18px] font-black uppercase tracking-[0.25em] text-white flex items-center gap-3">
                  <span className="w-2 h-7 bg-blue-500 rounded-full" />
                  Rannkly Mission Control
               </h1>
               <p className="text-[9px] font-black uppercase tracking-[0.4em] text-gray-700 ml-5 opacity-40">Personnel & Deployment Protocols</p>
            </div>

            <div className="relative group">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
              <input 
                placeholder="Search link or personnel..." 
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                className="w-full h-12 pl-12 pr-4 bg-[#0d0e12] border border-white/10 rounded-2xl text-[13px] placeholder:text-gray-800 outline-none focus:border-blue-500/20 transition-all text-white font-medium shadow-inner"
              />
            </div>
            
            {/* Nav Tabs */}
            <div className="flex items-center gap-2 px-1">
               <div className="flex-1 flex items-center p-1 bg-[#1e1f2b] rounded-xl border border-white/5 h-11 shadow-inner translate-z-0">
                  {['All', 'Direct', 'Groups'].map(tab => (
                    <button 
                      key={tab}
                      onClick={() => setActiveTab(tab as any)}
                      className={cn(
                        "flex-1 h-full text-[10px] font-black uppercase tracking-[0.1em] rounded-lg transition-all",
                        activeTab === tab ? "bg-[#3e76f5] text-white shadow-[0_4px_15px_rgba(62,118,245,0.4)]" : "text-gray-700 hover:text-gray-400"
                      )}
                    >
                      {tab}
                    </button>
                  ))}
               </div>
            </div>

            {/* Project Filter Section */}
            <div className="pt-2 px-1">
               <div className="flex items-center justify-between mb-3 px-3">
                  <h4 className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-700 flex items-center gap-2">SECTOR CONTROL</h4>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-800" />
               </div>
               <div className="relative" ref={dropdownRef}>
                  <button 
                    onClick={() => setProjectDropdownOpen(!isProjectDropdownOpen)}
                    className="w-full flex items-center justify-between px-4 h-11 bg-[#1e1f2b] border border-white/10 rounded-xl hover:bg-white/5 transition-all outline-none"
                  >
                     <div className="flex items-center gap-3">
                        <Briefcase className="w-3.5 h-3.5 text-blue-500" />
                        <span className="text-[12px] font-black text-white truncate max-w-[150px] tracking-tight">{selectedProjectName}</span>
                     </div>
                     <ChevronDown className={cn("w-3.5 h-3.5 text-gray-700 transition-transform", isProjectDropdownOpen && "rotate-180")} />
                  </button>
                  {isProjectDropdownOpen && (
                     <div className="absolute top-[52px] left-0 right-0 bg-[#1e1f2b] border border-white/10 rounded-2xl shadow-[0_40px_80px_rgba(0,0,0,0.8)] overflow-hidden z-[60]">
                        <button onClick={() => { setSelectedProjectId('all'); setProjectDropdownOpen(false); }} className="w-full px-5 py-3 text-left text-[11px] font-black uppercase tracking-widest hover:bg-blue-500/10 text-gray-400 hover:text-blue-500">All Projects</button>
                        <div className="max-h-60 overflow-y-auto custom-scrollbar border-t border-white/5">
                           {projects.map((p: any) => (
                              <button key={p._id} onClick={() => { setSelectedProjectId(p._id); setProjectDropdownOpen(false); }} className="w-full px-5 py-3 text-left text-[11px] font-black uppercase tracking-widest hover:bg-blue-500/10 text-gray-400 hover:text-blue-500 border-b border-white/5 last:border-0">{p.name}</button>
                           ))}
                        </div>
                     </div>
                  )}
               </div>
            </div>
          </div>

          {/* Sidebar Navigation - Mixed Members + Chats */}
          <div className="flex-1 overflow-y-auto custom-scrollbar px-5 pb-8 pt-6 space-y-8">
            {/* Direct Members (Active & Suggested) */}
            <ChatSection title="Personnel Operatives" canAdd={false}>
               <div className="space-y-1">
                  {/* Discovery Hub surfaced dynamically */}
                  {(userSearch.trim() !== '' ) && (
                     <div className="mb-4 animate-in fade-in slide-in-from-top-2 duration-300">
                        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-blue-500/60 mb-2 px-2 flex items-center gap-2">
                           <UsersIcon className="w-3 h-3" /> Personnel Identified
                        </p>
                        {filteredUsers.length > 0 ? filteredUsers.map(u => (
                           <div key={u._id} onClick={() => startDirectMessage(u._id)} className="group flex items-center gap-4 px-4 py-3 hover:bg-blue-500/5 rounded-2xl cursor-pointer transition-all border border-transparent hover:border-blue-500/10">
                              <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/10 bg-[#0d0e12]">
                                 <img src={u.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${u.firstName}`} alt="" />
                              </div>
                              <div className="flex-1 min-w-0">
                                 <p className="text-[13px] font-black text-white truncate leading-none mb-1">{u.firstName} {u.lastName}</p>
                                 <p className="text-[10px] text-gray-700 font-bold uppercase tracking-widest truncate">{u.email}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                 <User className="w-3.5 h-3.5 text-gray-800 group-hover:text-blue-500 transition-colors" />
                                 <Plus className="w-4 h-4 text-gray-700 group-hover:text-blue-500 transition-transform group-hover:rotate-90 duration-300" />
                              </div>
                           </div>
                        )) : (
                           <p className="text-[10px] text-gray-700 px-4 font-bold uppercase tracking-widest italic opacity-50">No personnel found.</p>
                        )}
                     </div>
                  )}

                  {filteredChats.filter(c => c.type === 'DIRECT').map(chat => (
                     <ChatListItem key={chat._id} chat={chat} orgName={organizationName} isSelected={selectedChat?._id === chat._id} onClick={() => setSelectedChat(chat)} user={user} />
                  ))}
               </div>
            </ChatSection>

            {/* Groups */}
            <ChatSection title="Squad Clusters" canAdd onClickAdd={() => setCreateModalOpen(true)}>
               <div className="space-y-1">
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
                  <button onClick={() => setSelectedChat(null)} className="md:hidden p-2 -ml-2 text-gray-500"><ChevronLeft className="w-6 h-6" /></button>
                  <div className="w-11 h-11 rounded-xl overflow-hidden border border-white/10 shadow-2xl relative group">
                     <img src={selectedChat.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${selectedChat.name}`} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500" />
                  </div>
                  <div>
                    <h2 className="text-[16px] font-black text-white flex items-center gap-2">{selectedChat.name}<ChevronDown className="w-4.5 h-4.5 text-gray-600" /></h2>
                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest flex items-center gap-2 mt-0.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)] animate-pulse" /> Cryptography Active</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                   <button onClick={() => setCreateModalOpen(true)} className="flex items-center gap-2.5 px-6 h-[44px] bg-[#1e1f2b] hover:bg-white/5 border border-white/10 rounded-[14px] text-[11px] font-black uppercase text-white shadow-lg active:scale-95 transition-all"><Plus className="w-4.5 h-4.5 text-blue-500" /> New Squad</button>
                   <div className="flex items-center gap-1.5 bg-[#1e1f2b]/60 p-1.5 rounded-[12px] border border-white/5">
                      {[SearchIcon, Bell, Reply, Mail].map((Icon, idx) => (
                         <button key={idx} className="p-2 text-gray-600 hover:text-white hover:bg-white/10 rounded-lg transition-all active:scale-95"><Icon className="w-4.5 h-4.5" /></button>
                      ))}
                   </div>
                </div>
              </div>

              {/* Chat Body */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-10 space-y-10 flex flex-col-reverse relative">
                <div ref={messagesEndRef} />
                {messages.map((m) => {
                  const isMe = m.senderId === user?._id;
                  return (
                    <div key={m._id || m.tempId} className={cn("flex gap-5 max-w-[85%]", isMe ? "ml-auto flex-row-reverse" : "mr-auto")}>
                      <div className="w-11 h-11 rounded-2xl overflow-hidden shrink-0 border border-white/10 bg-[#171821] shadow-xl"><img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${m.senderName}`} alt="" /></div>
                      <div className={cn("flex flex-col gap-2.5", isMe ? "items-end" : "items-start")}>
                         <div className={cn("flex items-center gap-3 px-1", isMe ? "flex-row-reverse" : "")}>
                            <p className="text-[13px] font-bold text-white mb-1.5">{m.senderName}</p>
                            <span className="text-[9px] text-gray-750 font-black uppercase tracking-[0.1em]">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                         </div>
                         <div className={cn("relative px-6 py-4 rounded-[24px] text-[14px] font-medium leading-[1.8] group", isMe ? "bg-[#3e76f5] text-white rounded-tr-none shadow-blue-500/20" : "bg-[#171821] text-[#b4b4c7] border border-white/5 rounded-tl-none")}>
                            {m.message}
                            {/* Hover Actions used here */}
                            <div className={cn("absolute top-0 flex items-center gap-1 p-1.5 bg-[#1e1f2b] border border-white/10 rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 transition-all -translate-y-1/2", isMe ? "right-full mr-4" : "left-full ml-4")}>
                               <button onClick={() => setReplyTo(m)} className="p-2 text-gray-500 hover:text-blue-500 rounded-lg"><Reply className="w-4 h-4" /></button>
                               <button className="p-2 text-gray-500 hover:text-white rounded-lg"><Share2 className="w-4 h-4" /></button>
                               <button className="p-2 text-gray-500 hover:text-white rounded-lg"><MoreHorizontal className="w-4 h-4" /></button>
                            </div>
                         </div>
                      </div>
                    </div>
                  );
                })}
                {typingUsers.length > 0 && (
                   <div className="flex items-center gap-3 pl-16 py-4"><p className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-500 animate-pulse">Squad Transmission in progress..</p></div>
                )}
                {loading && (
                   <div className="absolute inset-0 flex items-center justify-center bg-[#0d0e12]/60 z-10 backdrop-blur-sm">
                      <div className="flex flex-col items-center gap-4">
                         <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin shadow-[0_0_20px_rgba(62,118,245,0.4)]" />
                         <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest animate-pulse">Syncing Mission Data...</p>
                      </div>
                   </div>
                )}
              </div>

              {/* Input Area */}
              <div className="p-10 bg-[#0d0e12] shrink-0 border-t border-white/5">
                 <div className="bg-[#171821] rounded-[28px] border border-white/10 shadow-[0_30px_90px_rgba(0,0,0,0.5)] overflow-hidden relative">
                    {/* Mention Results used here */}
                    {showMentionUI !== 'NONE' && (
                       <div className="absolute bottom-full left-4 mb-4 w-72 bg-[#1e1f2b] border border-blue-500/30 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] p-2 z-[70] animate-in slide-in-from-bottom-2">
                          <div className="flex items-center justify-between p-3 border-b border-white/5 mb-1">
                             <p className="text-[10px] font-black text-gray-600 uppercase tracking-widest">{showMentionUI === 'USER' ? 'Tag Personnel' : 'Link Ticket'}</p>
                             <button onClick={() => setShowMentionUI('NONE')} className="text-gray-700 hover:text-white transition-colors"><X className="w-3.5 h-3.5" /></button>
                          </div>
                          {orgUsers.slice(0, 3).map(u => (
                             <div key={u._id} onClick={() => { setInputText(prev => prev + u.firstName + ' '); setShowMentionUI('NONE'); }} className="flex items-center gap-3 p-3 hover:bg-blue-500/10 rounded-xl cursor-pointer group transition-all">
                                <div className="w-9 h-9 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-500 font-black shadow-inner shadow-blue-500/10 uppercase">{u.firstName[0]}</div>
                                <div className="flex-1 min-w-0">
                                   <p className="text-[13px] font-black text-white truncate">{u.firstName} {u.lastName}</p>
                                   <p className="text-[9px] text-gray-700 font-bold uppercase tracking-widest truncate leading-none mt-0.5">Operative active</p>
                                </div>
                                <Check className="w-4 h-4 text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                             </div>
                          ))}
                       </div>
                    )}

                    {replyTo && (
                       <div className="mx-3 mt-3 p-4 bg-blue-500/5 border border-blue-500/10 rounded-2xl flex items-center justify-between animate-in slide-in-from-top-1 duration-300">
                          <div className="flex items-center gap-3">
                             <div className="w-1.5 h-9 bg-blue-500 rounded-full" />
                             <div>
                                <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-1">Replying to {replyTo.senderName}</p>
                                <p className="text-[12px] text-gray-600 truncate max-w-lg italic">"{replyTo.message}"</p>
                             </div>
                          </div>
                          <button onClick={() => setReplyTo(null)} className="p-2 text-gray-700 hover:text-white"><X className="w-4 h-4" /></button>
                       </div>
                    )}

                    <textarea ref={inputRef} value={inputText} onChange={handleInputChange} onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())} placeholder="Secure Mission Transmission..." className="w-full bg-transparent px-8 py-6 text-[15px] outline-none min-h-[70px] max-h-48 text-white placeholder:text-gray-800 placeholder:font-black placeholder:uppercase tracking-tight" />
                    <div className="px-6 pb-6 flex items-center justify-between">
                       <div className="flex items-center gap-1">
                          {[ImageIcon, Video, Paperclip, Smile, AtSign, Hash].map((Icon, idx) => (
                             <div key={idx} className="relative group">
                                <button className="p-3 text-gray-650 hover:text-blue-500 rounded-xl transition-all"><Icon className="w-5 h-5" /></button>
                                {Icon === ImageIcon && <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={e => handleFileUpload(e, 'IMAGE')} />}
                             </div>
                          ))}
                       </div>
                       <button onClick={handleSend} disabled={!inputText.trim()} className="px-10 py-3.5 bg-[#3e76f5] hover:bg-[#3466d6] text-white rounded-2xl text-[13px] font-black uppercase tracking-widest shadow-lg transition-all active:scale-95 disabled:opacity-30">Deploy</button>
                    </div>
                 </div>
              </div>
            </>
          ) : (
            <div className="text-center space-y-10 px-8">
               <div className="w-24 h-24 bg-blue-500/10 rounded-[32px] flex items-center justify-center text-blue-500 mx-auto shadow-2xl relative">
                  <MessagesSquare className="w-12 h-12" />
               </div>
               <div className="space-y-4">
                  <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white">Secure Nexus</h3>
                  <p className="text-[11px] text-gray-700 max-w-sm mx-auto font-black uppercase tracking-[0.3em] leading-loose opacity-60">Ready for cryptographic squad synchronization. Establish personnel connection.</p>
               </div>
               <button onClick={() => setCreateModalOpen(true)} className="h-14 px-12 bg-[#3e76f5] hover:bg-blue-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-[0.4em] shadow-lg transition-all flex items-center gap-3 mx-auto"><Plus className="w-4 h-4" /> Initialize Link</button>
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
      <div className="group">
         <div className="flex items-center justify-between mb-5 px-5">
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-750 group-hover:text-blue-500/60 transition-colors uppercase tracking-[0.3em]">{title}</h4>
            {canAdd && <Plus className="w-4.5 h-4.5 text-gray-800 hover:text-blue-500 cursor-pointer transition-all active:rotate-90 duration-300" onClick={onClickAdd} />}
         </div>
         <div className="space-y-0.5">{children}</div>
      </div>
   );
}

function ChatListItem({ chat, isSelected, onClick, user, orgName }: any) {
  return (
    <div onClick={onClick} className={cn("group px-5 py-4 rounded-[24px] flex items-center gap-5 cursor-pointer transition-all border border-transparent mb-1", isSelected ? "bg-[#1e1f3b] border-blue-500/20 shadow-xl" : "hover:bg-white/5 opacity-70 hover:opacity-100")}>
      <div className="w-13 h-13 rounded-2xl overflow-hidden shrink-0 border border-white/5 shadow-2xl relative">
        <img src={chat.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${chat.name}`} alt="" />
        <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#171821] flex items-center justify-center border-2 border-[#171821] shadow-2xl">
           <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.8)]" />
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center mb-1.5">
          <h3 className="text-[14px] font-black text-white/95 truncate tracking-tight uppercase leading-none">{chat.name}</h3>
          <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">{chat.updatedAt ? new Date(chat.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '1:24 PM'}</span>
        </div>
        <div className="flex items-center gap-2">
           <p className="text-[12px] text-gray-600 font-bold truncate tracking-tight flex-1">
             {chat.type === 'GROUP' ? <span className="text-blue-500/60 uppercase text-[9px] mr-2 tracking-[0.1em]">{orgName}</span> : null}
             {chat.lastSender === user?._id && <span className="text-blue-400 mr-2 font-black text-[10px]">You:</span>}
             {chat.lastMessage || 'Link standby..'}
           </p>
           {!isSelected && <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.8)]" />}
        </div>
      </div>
    </div>
  );
}
