import { useState, useRef, useEffect } from 'react';
import html2canvas from 'html2canvas';
import { 
  Share2, 
  Link as LinkIcon, 
  Mail, 
  MessageCircle, 
  Image as ImageIcon, 
  Download, 
  Copy, 
  Check, 
  X,
  AlertCircle,
  FileText,
  Layout,
  Send
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Ticket } from '../../types';
import { generateShareLink, shareByEmail } from '../../services/share.service';
import { format } from 'date-fns';

interface ShareModalProps {
  ticket: Ticket;
  isOpen: boolean;
  onClose: () => void;
}

type ShareMode = 'LINK' | 'EMAIL' | 'WHATSAPP' | 'IMAGE';

export const ShareTicketModal = ({ ticket, isOpen, onClose }: ShareModalProps) => {
  const [mode, setMode] = useState<ShareMode>('LINK');
  const [permission, setPermission] = useState<'VIEW' | 'EDIT'>('VIEW');
  const [expiry, setExpiry] = useState('7');
  const [emailList, setEmailList] = useState('');
  const [personalMessage, setPersonalMessage] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string>('');

  const [includeDesc, setIncludeDesc] = useState(true);
  const [selectedItems, setSelectedItems] = useState<string[]>(
    ticket.checklist?.map(item => item._id) || []
  );

  const captureCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setMode('LINK');
      setPreviewImage(null);
      setShareUrl('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGenerateLink = async () => {
    setIsSharing(true);
    try {
      const res = await generateShareLink(ticket._id, { 
        permission, 
        days: parseInt(expiry) 
      });
      if (res.success) {
        setShareUrl(res.data.shareUrl);
      }
    } catch (err) {
      console.error('Link generation failed:', err);
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyLink = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendEmail = async () => {
    if (!emailList) return;
    setIsSharing(true);
    try {
      const emails = emailList.split(',').map(e => e.trim()).filter(e => e);
      await shareByEmail(ticket._id, { 
        emails, 
        permission, 
        message: personalMessage 
      });
      onClose();
    } catch (err) {
      console.error('Email sharing failed:', err);
    } finally {
      setIsSharing(false);
    }
  };

  const generateImage = async () => {
    if (!captureCardRef.current) return;
    setIsCapturing(true);
    try {
      const canvas = await html2canvas(captureCardRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        logging: false,
        useCORS: true,
      });
      setPreviewImage(canvas.toDataURL('image/png'));
    } catch (err) {
      console.error('Image capture failed:', err);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleDownload = () => {
    if (!previewImage) return;
    const link = document.createElement('a');
    link.download = `Infino-Ticket-${ticket._id.substring(0, 8)}.png`;
    link.href = previewImage;
    link.click();
  };

  const handleWhatsAppShare = () => {
    const link = shareUrl || `${window.location.origin}/tickets/share/temp`; // Pre-generate needed
    const text = encodeURIComponent(`Check out this ticket on Infino: ${link}`);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const PRIORITY_COLORS = {
    LOW: 'text-slate-500 bg-slate-100',
    MEDIUM: 'text-blue-600 bg-blue-100',
    HIGH: 'text-orange-600 bg-orange-100',
    CRITICAL: 'text-red-700 bg-red-100',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[32px] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600 rounded-2xl shadow-lg shadow-blue-200">
              <Share2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">Elite Transmission</h3>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-0.5">Secure Collaboration Gateway</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex p-2 gap-1 bg-slate-100 m-6 rounded-2xl">
          {(['LINK', 'EMAIL', 'WHATSAPP', 'IMAGE'] as ShareMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                mode === m ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {m === 'LINK' && <LinkIcon className="w-4 h-4" />}
              {m === 'EMAIL' && <Mail className="w-4 h-4" />}
              {m === 'WHATSAPP' && <MessageCircle className="w-4 h-4" />}
              {m === 'IMAGE' && <ImageIcon className="w-4 h-4" />}
              {m}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-8 pb-8 flex flex-col gap-6 custom-scrollbar">
          
          {mode === 'LINK' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-300">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-label">Scope of Access</label>
                  <select 
                    value={permission} 
                    onChange={e => setPermission(e.target.value as any)}
                    className="input-field py-2.5 text-xs font-bold"
                  >
                    <option value="VIEW">View Only (Secured)</option>
                    <option value="EDIT">Full Collaboration (Edit)</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-label">Token Persistence</label>
                  <select 
                    value={expiry} 
                    onChange={e => setExpiry(e.target.value)}
                    className="input-field py-2.5 text-xs font-bold"
                  >
                    <option value="1">Expire in 24 Hours</option>
                    <option value="7">Expire in 7 Days</option>
                    <option value="30">Expire in 30 Days</option>
                  </select>
                </div>
              </div>

              {!shareUrl ? (
                <button 
                  onClick={handleGenerateLink}
                  disabled={isSharing}
                  className="btn-primary w-full py-4 text-xs font-black tracking-[0.2em] relative overflow-hidden"
                >
                  {isSharing ? 'Generating Secure Token...' : 'PROVISION ACCESS LINK'}
                </button>
              ) : (
                <div className="p-6 bg-slate-50 rounded-[32px] border border-slate-100 space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="flex-1 bg-white border border-slate-200 rounded-2xl px-5 py-3.5 text-xs text-slate-500 font-bold tracking-tight truncate shadow-sm">
                      {shareUrl}
                    </div>
                    <button 
                      onClick={handleCopyLink}
                      className="p-3.5 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95"
                    >
                      {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                    </button>
                  </div>
                  <div className="flex flex-col items-center gap-4 py-4 bg-white rounded-[24px] border border-slate-100 shadow-sm relative overflow-hidden">
                     <div className="absolute top-0 left-0 w-full h-1 bg-blue-600/10" />
                     <QRCodeSVG value={shareUrl} size={140} />
                     <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Scan for Instant Mobile Board Access</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === 'EMAIL' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-300">
              <div className="space-y-2">
                <label className="text-label">Recipient List</label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="name@business.com, colleague@infino.com"
                  value={emailList}
                  onChange={e => setEmailList(e.target.value)}
                />
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">Comma separated emails only</p>
              </div>

              <div className="space-y-2">
                <label className="text-label">Contextual Directive (Optional)</label>
                <textarea 
                  className="input-field min-h-[100px] resize-none" 
                  placeholder="Hey, can you review the checkilst items on this ticket?"
                  value={personalMessage}
                  onChange={e => setPersonalMessage(e.target.value)}
                />
              </div>

              <button 
                onClick={handleSendEmail}
                disabled={isSharing || !emailList}
                className="btn-primary w-full py-4 text-xs font-black tracking-[0.2em] relative overflow-hidden group"
              >
                <Send className="w-4 h-4 absolute left-8 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                {isSharing ? 'Transmitting Invitations...' : 'DISPATCH COLLABORATION INVITES'}
              </button>
            </div>
          )}

          {mode === 'IMAGE' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-300">
               <div className="flex flex-col gap-4 bg-slate-50 p-6 rounded-[24px] border border-slate-100">
                  <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-[0.2em] flex items-center gap-2">
                    <Layout className="w-4 h-4 text-blue-500" /> Synthesis Configuration
                  </h4>
                  <div className="flex flex-wrap gap-6 pt-3">
                    <label className="flex items-center gap-3 cursor-pointer group">
                       <input type="checkbox" checked={includeDesc} onChange={() => setIncludeDesc(!includeDesc)} className="w-4 h-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500" />
                       <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest group-hover:text-slate-900 transition-colors">Description</span>
                    </label>
                    <div className="w-[1px] h-4 bg-slate-300 mx-1" />
                    <label className="flex items-center gap-3 cursor-pointer group">
                       <input type="checkbox" checked={selectedItems.length > 0} onChange={() => setSelectedItems(selectedItems.length > 0 ? [] : ticket.checklist?.map(i => i._id) || [])} className="w-4 h-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500" />
                       <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest group-hover:text-slate-900 transition-colors">Full Checklist</span>
                    </label>
                  </div>
                  
                  {ticket.checklist && ticket.checklist.length > 0 && selectedItems.length > 0 && (
                    <div className="mt-4 p-5 bg-white rounded-[20px] border border-slate-200 max-h-48 overflow-y-auto custom-scrollbar space-y-3 shadow-inner">
                        <div className="flex justify-between items-center pb-2 border-b border-slate-50">
                           <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.1em]">Verification Queue</span>
                           <span className="text-[9px] font-black text-blue-600 uppercase tracking-[0.1em]">{selectedItems.length} Selection</span>
                        </div>
                        {ticket.checklist.map(item => (
                          <div key={item._id} className="flex items-center gap-3 group/item">
                             <input 
                              type="checkbox" 
                              checked={selectedItems.includes(item._id)} 
                              onChange={() => setSelectedItems(prev => prev.includes(item._id) ? prev.filter(id => id !== item._id) : [...prev, item._id])}
                              className="w-4 h-4 rounded-md border-slate-200 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer"
                             />
                             <span className={`text-[11px] font-bold tracking-tight transition-colors ${item.isDone ? 'text-slate-300 line-through' : 'text-slate-600 group-hover/item:text-slate-900'}`}>{item.title}</span>
                          </div>
                        ))}
                    </div>
                  )}
               </div>

               <div className="flex flex-col gap-5">
                 <div className="flex justify-between items-center px-1">
                    <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-[0.2em] flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-blue-500" /> Intelligence Synthesis
                    </h4>
                    {previewImage && (
                      <button onClick={() => setPreviewImage(null)} className="text-[9px] font-black text-red-500 uppercase tracking-widest hover:underline transition-all">Clear Environment</button>
                    )}
                 </div>
                 
                 {!previewImage ? (
                   <div className="relative group overflow-hidden bg-white border border-slate-200/60 rounded-[32px] shadow-2xl transform scale-[0.88] origin-top transition-all hover:scale-[0.91]">
                      {/* HIDDEN CAPTURE TARGET */}
                      <div 
                        ref={captureCardRef}
                        className="p-10 bg-white w-full max-w-[500px] border border-transparent"
                      >
                         <div className="space-y-8">
                            <div className="flex justify-between items-start">
                              <span className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-[0.25em] border shadow-sm ring-4 ${PRIORITY_COLORS[ticket.priority]}`}>
                                {ticket.priority} PRIORITY
                              </span>
                              <div className="flex items-center gap-2 opacity-50">
                                 <div className="w-4 h-4 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-lg shadow-lg shadow-blue-200" />
                                 <span className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-900 leading-none">Infino</span>
                              </div>
                            </div>
                            
                            <div className="space-y-1">
                               <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest ml-1 opacity-60">Ticket Intelligence Report</p>
                               <h2 className="text-2xl font-black text-slate-950 leading-tight tracking-tight">{ticket.title}</h2>
                            </div>
                            
                            {includeDesc && ticket.description && (
                              <div className="space-y-3 bg-slate-50/50 p-5 rounded-[20px] border border-slate-100">
                                <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 px-1">
                                  <FileText className="w-3.5 h-3.5 text-blue-500" /> Strategic Context
                                </div>
                                <p className="text-[13px] font-medium text-slate-700 leading-relaxed antialiased">{ticket.description}</p>
                              </div>
                            )}

                            {selectedItems.length > 0 && (
                              <div className="space-y-5 pt-2">
                                <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 px-1">
                                  <AlertCircle className="w-3.5 h-3.5 text-blue-500" /> Critical Verification Points ({selectedItems.length})
                                </div>
                                <div className="space-y-4">
                                  {ticket.checklist?.filter(i => selectedItems.includes(i._id)).map(item => (
                                    <div key={item._id} className="flex items-start gap-4">
                                      <div className={`mt-0.5 w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 shadow-sm ${item.isDone ? 'bg-emerald-500 border-emerald-500' : 'bg-slate-50 border-slate-200'}`}>
                                        {item.isDone && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                                      </div>
                                      <span className={`text-[14px] font-bold leading-snug tracking-tight ${item.isDone ? 'text-slate-300 line-through' : 'text-slate-800'}`}>
                                        {item.title}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="pt-10 flex justify-between items-center border-t border-slate-50">
                               <div className="flex flex-col">
                                  <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Generation Timestamp</span>
                                  <span className="text-[10px] font-black text-slate-900 tracking-tighter uppercase">{format(new Date(), 'EEEE, MMMM d, yyyy')}</span>
                               </div>
                               <div className="flex flex-col items-end">
                                  <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Internal Hash</span>
                                  <span className="text-[10px] font-black text-slate-900 tracking-tighter uppercase font-mono">{ticket._id.substring(0, 12)}</span>
                               </div>
                            </div>
                         </div>
                      </div>
                      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[4px] opacity-0 group-hover:opacity-100 transition-all duration-500 flex items-center justify-center">
                         <button 
                          onClick={generateImage}
                          className="bg-white text-slate-950 px-8 py-4 rounded-[20px] font-black text-[12px] uppercase tracking-[0.2em] shadow-[0_20px_50px_rgba(0,0,0,0.3)] flex items-center gap-3 hover:bg-blue-600 hover:text-white transition-all transform hover:scale-105 active:scale-95"
                         >
                           {isCapturing ? 'Synthesizing Architecture...' : 'Capture Strategic Snippet'}
                         </button>
                      </div>
                   </div>
                 ) : (
                   <div className="space-y-6 animate-in zoom-in-95 duration-500">
                      <div className="relative group rounded-[32px] overflow-hidden border-8 border-slate-50 shadow-[0_30px_60px_-12px_rgba(0,0,0,0.15)] ring-1 ring-slate-100">
                         <img src={previewImage} alt="Preview" className="w-full h-auto" />
                         <div className="absolute top-6 right-6 flex gap-3">
                           <button onClick={handleDownload} className="p-4 bg-white/90 backdrop-blur-md text-blue-600 rounded-[20px] shadow-2xl hover:scale-110 transition-transform active:scale-95 border border-white/40">
                             <Download className="w-6 h-6" />
                           </button>
                         </div>
                      </div>
                      <div className="flex gap-4">
                        <button onClick={handleDownload} className="btn-primary flex-1 py-4 text-[11px] tracking-[0.2em]">Export Global Image</button>
                        <button onClick={handleWhatsAppShare} className="btn-secondary flex-1 py-4 text-[11px] tracking-[0.2em] border-emerald-100 text-emerald-600 bg-emerald-50/30 hover:bg-emerald-50">Broadcast via WhatsApp</button>
                      </div>
                   </div>
                 )}
               </div>
            </div>
          )}

          {mode === 'WHATSAPP' && (
             <div className="text-center py-16 px-6 space-y-8 animate-in slide-in-from-bottom-6 duration-500">
                <div className="w-24 h-24 bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-[40px] flex items-center justify-center mx-auto shadow-[0_15px_30px_-10px_rgba(16,185,129,0.3)] text-emerald-600 ring-2 ring-emerald-50/50 relative overflow-hidden group">
                  <div className="absolute inset-0 bg-emerald-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <MessageCircle className="w-12 h-12 relative z-10 transition-transform duration-500 group-hover:scale-110 group-hover:rotate-12" />
                </div>
                <div className="space-y-3">
                  <h4 className="text-2xl font-black text-slate-900 tracking-tight leading-none uppercase">Rapid Broadcaster</h4>
                  <p className="text-slate-400 text-sm font-medium leading-relaxed max-w-[320px] mx-auto italic">High-velocity transmission of workspace intelligence directly to mobile endpoints.</p>
                </div>
                <button 
                  onClick={handleWhatsAppShare}
                  className="px-12 py-5 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-[24px] font-black text-[13px] uppercase tracking-[0.2em] shadow-[0_12px_24px_-8px_rgba(37,211,102,0.5)] transition-all active:scale-95 flex items-center gap-3 mx-auto transform hover:-translate-y-1"
                >
                  <MessageCircle className="w-5 h-5 fill-current" /> Initialize WhatsApp Link
                </button>
             </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="px-10 py-6 border-t border-slate-100 bg-slate-50/30 flex justify-between items-center">
           <div className="flex items-center gap-2 text-[9px] font-black text-slate-400 uppercase tracking-widest">
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse shadow-[0_0_8px_rgba(37,99,235,0.4)]" />
              E2E Encryption Synthesis Active
           </div>
           <p className="text-[10px] font-black text-slate-300 uppercase italic opacity-60">Infino Precision Cloud v2.1</p>
        </div>
      </div>
    </div>
  );
};
