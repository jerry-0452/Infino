import { useState, useRef, useEffect } from 'react';
import html2canvas from 'html2canvas';
import { 
  Share2, 
  Link as LinkIcon, 
  Image as ImageIcon, 
  Download, 
  Copy, 
  Check, 
  X,
  MessageCircle,
  Mail,
  Zap,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  ClipboardCheck,
  AlertTriangle,
  Eye,
  Edit3,
  Clock
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Ticket } from '../../types';
import { generateShareLink } from '../../services/share.service';
import { format } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ShareModalProps {
  ticket: Ticket;
  isOpen: boolean;
  onClose: () => void;
}

type ShareMode = 'LINK' | 'IMAGE';

export const ShareTicketModal = ({ ticket, isOpen, onClose }: ShareModalProps) => {
  const [mode, setMode] = useState<ShareMode>('LINK');
  const [permission, setPermission] = useState<'VIEW' | 'EDIT'>('VIEW');
  const [expiry, setExpiry] = useState('7');
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [justGenerated, setJustGenerated] = useState(false);

  const [selectedItems, setSelectedItems] = useState<string[]>(
    ticket.checklist?.map(item => item._id) || []
  );

  const captureCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setMode('LINK');
      setPreviewImage(null);
      setShareUrl('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGenerateLink = async () => {
    setIsSharing(true);
    setError(null);
    try {
      const res = await generateShareLink(ticket._id, { 
        permission, 
        days: parseInt(expiry) 
      });
      if (res.success) {
        setShareUrl(res.data.shareUrl);
        setJustGenerated(true);
        setTimeout(() => setJustGenerated(false), 2000);
      } else {
        setError(res.message || 'Transmission failed. Sector unreachable.');
      }
    } catch (err: any) {
      console.error('Link generation failed:', err);
      setError(err?.response?.data?.message || 'Nexus Protocol Error: Connection refused.');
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

  const handleWhatsAppShare = () => {
    const text = `Check out this ticket on Infino: ${ticket.title}\n${shareUrl || window.location.href}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleEmailShare = () => {
    const subject = `Shared Ticket: ${ticket.title}`;
    const body = `You can view the ticket details here: ${shareUrl || window.location.href}\n\nTitle: ${ticket.title}\nDescription: ${ticket.description}`;
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const generateImage = async () => {
    if (!captureCardRef.current) return;
    setIsCapturing(true);
    try {
      // Small delay to ensure styles are applied
      await new Promise(r => setTimeout(r, 100));
      const canvas = await html2canvas(captureCardRef.current, {
        backgroundColor: '#ffffff',
        scale: 3, // Higher scale for premium look
        logging: false,
        useCORS: true,
        allowTaint: true,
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
    link.download = `Infino-${ticket._id.substring(0, 8)}.png`;
    link.href = previewImage;
    link.click();
  };

  const handleCopyImageToClipboard = async () => {
    if (!previewImage) return;
    try {
      const response = await fetch(previewImage);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy image:', err);
    }
  };

  // Download QR code as image
  const handleDownloadQR = () => {
    if (!shareUrl) return;
    const svgEl = document.getElementById('share-qr-code');
    if (!svgEl) return;
    
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new window.Image();
    
    canvas.width = 512;
    canvas.height = 512;
    
    img.onload = () => {
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 512, 512);
        ctx.drawImage(img, 0, 0, 512, 512);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.download = `Infino-QR-${ticket._id.substring(0, 8)}.png`;
        a.href = pngUrl;
        a.click();
      }
    };
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
  };

  const PRIORITY_THEMES: Record<string, string> = {
    LOW: 'bg-slate-100 text-slate-600 border-slate-200',
    MEDIUM: 'bg-blue-50 text-blue-600 border-blue-100',
    HIGH: 'bg-orange-50 text-orange-600 border-orange-100',
    CRITICAL: 'bg-red-50 text-red-600 border-red-100',
    FIRST: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-md" onClick={(e) => { e.stopPropagation(); onClose(); }} />
      
      <div className="relative bg-card w-full max-w-2xl rounded-[2.5rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.3)] border border-main overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-8 py-6 border-b border-main flex items-center justify-between bg-input/20">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-600/20">
              <Share2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-black text-main tracking-tight">Share Ticket</h3>
              <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em] mt-0.5">Share via Link or Image</p>
            </div>
          </div>
          <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="p-2 text-muted hover:text-main hover:bg-input rounded-xl transition-all active:scale-90">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Global Choice */}
        <div className="flex p-2 gap-2 bg-input/40 m-8 rounded-3xl border border-main">
          <button
            onClick={() => setMode('LINK')}
            className={cn(
              "flex-1 flex items-center justify-center gap-3 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all",
              mode === 'LINK' ? 'bg-card text-blue-600 shadow-xl border border-main' : 'text-muted hover:text-main'
            )}
          >
            <LinkIcon className="w-4 h-4" />
            Share Full Ticket
          </button>
          <button
            onClick={() => setMode('IMAGE')}
            className={cn(
              "flex-1 flex items-center justify-center gap-3 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all",
              mode === 'IMAGE' ? 'bg-card text-blue-600 shadow-xl border border-main' : 'text-muted hover:text-main'
            )}
          >
            <ImageIcon className="w-4 h-4" />
            Share as Image
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-8 pb-10 flex flex-col gap-8 custom-scrollbar">
          
          {mode === 'LINK' && (
            <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
               <div className="grid grid-cols-2 gap-6">
                 <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">Permission</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setPermission('VIEW')}
                        className={cn(
                          "h-14 rounded-2xl border flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all",
                          permission === 'VIEW'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/20'
                            : 'bg-input border-main text-muted hover:text-main hover:border-blue-500/30'
                        )}
                      >
                        <Eye className="w-3.5 h-3.5" /> View Only
                      </button>
                      <button
                        onClick={() => setPermission('EDIT')}
                        className={cn(
                          "h-14 rounded-2xl border flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all",
                          permission === 'EDIT'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/20'
                            : 'bg-input border-main text-muted hover:text-main hover:border-blue-500/30'
                        )}
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Can Edit
                      </button>
                    </div>
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">Link Expiry</label>
                    <select 
                      value={expiry} 
                      onChange={e => setExpiry(e.target.value)}
                      className="w-full h-14 bg-input border border-main rounded-2xl px-4 text-xs font-bold text-main appearance-none outline-none focus:border-blue-500 transition-all cursor-pointer"
                    >
                      <option value="1">24 Hours</option>
                      <option value="7">7 Days</option>
                      <option value="30">30 Days</option>
                      <option value="0">Never Expire</option>
                    </select>
                 </div>
               </div>

               {/* Permission info badge */}
               <div className={cn(
                 "p-4 rounded-2xl border flex items-start gap-3",
                 permission === 'VIEW'
                   ? 'bg-blue-500/5 border-blue-500/15'
                   : 'bg-amber-500/5 border-amber-500/15'
               )}>
                 {permission === 'VIEW' ? (
                   <Eye className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                 ) : (
                   <Edit3 className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                 )}
                 <div>
                   <p className={cn("text-[11px] font-black uppercase tracking-widest", permission === 'VIEW' ? 'text-blue-500' : 'text-amber-500')}>
                     {permission === 'VIEW' ? 'View Only Access' : 'Full Edit Access'}
                   </p>
                   <p className="text-[10px] text-muted mt-0.5 leading-relaxed">
                     {permission === 'VIEW'
                       ? 'Recipients can view the ticket details but cannot make any changes. Perfect for stakeholders and external reviewers.'
                       : 'Recipients can view and edit the ticket — including title, description, checklist, and comments. Use for active collaborators only.'}
                   </p>
                 </div>
               </div>



                {error && (
                  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
                    <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
                    <p className="text-[10px] font-black text-red-500 uppercase tracking-widest leading-relaxed">{error}</p>
                  </div>
                )}

               {!shareUrl ? (
                 <button 
                  onClick={handleGenerateLink}
                  disabled={isSharing}
                  className="w-full h-16 bg-blue-600 text-white rounded-[2rem] text-xs font-black uppercase tracking-[0.25em] flex items-center justify-center gap-3 hover:bg-blue-700 transition-all shadow-xl shadow-blue-600/20 active:scale-[0.98] disabled:opacity-50"
                 >
                   {isSharing ? <Zap className="w-5 h-5 animate-spin" /> : <LinkIcon className="w-5 h-5" />}
                   {isSharing ? 'Generating Link...' : 'Generate Share Link'}
                 </button>
               ) : (
                 <div className="space-y-8 animate-in zoom-in-95 duration-500">
                    <div className={cn(
                      "p-8 bg-input/20 border-2 rounded-[3rem] space-y-8 shadow-2xl transition-all duration-700",
                      justGenerated ? "border-emerald-500/40 shadow-emerald-500/10 scale-[1.01]" : "border-blue-500/20 shadow-blue-500/5"
                    )}>
                       <div className="space-y-3">
                          <div className="flex items-center justify-between ml-1">
                             <label className={cn(
                               "text-[10px] font-black uppercase tracking-[0.3em] transition-colors",
                               justGenerated ? "text-emerald-500" : "text-blue-500"
                             )}>
                               {justGenerated ? "Link Generated Successfully" : "Share URL"}
                             </label>
                             {justGenerated && <Sparkles className="w-4 h-4 text-emerald-500 animate-pulse" />}
                          </div>
                          <div className="flex items-center gap-3">
                             <div className="flex-1 h-14 bg-card border border-main rounded-2xl px-5 flex items-center text-xs font-bold text-main truncate tracking-tight shadow-inner">
                                {shareUrl}
                             </div>
                             <button 
                               onClick={handleCopyLink}
                               className={cn(
                                 "w-14 h-14 rounded-2xl flex items-center justify-center transition-all shadow-lg active:scale-90",
                                 copied ? "bg-emerald-500 text-white" : "bg-blue-600 text-white hover:bg-blue-700"
                               )}
                             >
                               {copied ? <CheckCircle2 className="w-6 h-6" /> : <Copy className="w-6 h-6" />}
                             </button>
                          </div>
                           <button onClick={() => window.open(shareUrl, "_blank")} className="w-full h-12 bg-input border border-main rounded-xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted hover:text-main transition-all mt-2"><ExternalLink className="w-4 h-4" /> Open Share Link in New Tab</button>
                       </div>

                       <div className="grid grid-cols-2 gap-4">
                          <button onClick={handleWhatsAppShare} className="h-14 bg-[#25D366]/10 text-[#25D366] rounded-2xl border border-[#25D366]/20 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest hover:bg-[#25D366]/20 transition-all">
                             <MessageCircle className="w-4 h-4" /> WhatsApp
                          </button>
                          <button onClick={handleEmailShare} className="h-14 bg-indigo-500/10 text-indigo-500 rounded-2xl border border-indigo-500/20 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest hover:bg-indigo-500/20 transition-all">
                             <Mail className="w-4 h-4" /> Email
                          </button>
                          <button 
                            onClick={() => {
                              const text = `Ticket Review: ${ticket.title} - ${shareUrl}`;
                              window.open(`https://teams.microsoft.com/l/chat/0/0?users=&message=${encodeURIComponent(text)}`, '_blank');
                            }} 
                            className="h-14 bg-blue-500/10 text-blue-500 rounded-2xl border border-blue-500/20 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest hover:bg-blue-500/20 transition-all"
                          >
                             <Share2 className="w-4 h-4" /> MS Teams
                          </button>
                          <button 
                            onClick={() => {
                              handleCopyLink();
                              window.open(`https://chat.google.com/`, '_blank');
                            }} 
                            className="h-14 bg-emerald-500/10 text-emerald-500 rounded-2xl border border-emerald-500/20 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500/20 transition-all"
                          >
                             <Sparkles className="w-4 h-4" /> G Chat
                          </button>
                       </div>
                    </div>

                    {/* QR Code Section */}
                    <div className="flex flex-col items-center gap-4 py-8 bg-card border border-main rounded-[2.5rem] shadow-sm">
                       <div className="p-4 bg-white rounded-2xl shadow-lg border border-slate-100">
                         <QRCodeSVG 
                           id="share-qr-code"
                           value={shareUrl} 
                           size={180} 
                           level="H"
                           includeMargin={true}
                           bgColor="#ffffff"
                           fgColor="#000000"
                         />
                       </div>
                       <p className="text-[10px] font-black text-muted uppercase tracking-[0.2em] mt-2">Scan QR Code to Open Ticket</p>
                       <div className="flex items-center gap-3">
                         <button
                           onClick={handleDownloadQR}
                           className="flex items-center gap-2 px-4 py-2 bg-input border border-main rounded-xl text-[10px] font-black uppercase tracking-widest text-muted hover:text-main transition-all"
                         >
                           <Download className="w-3.5 h-3.5" /> Download QR
                         </button>
                         <button
                           onClick={() => {
                             const svgEl = document.getElementById('share-qr-code');
                             if (svgEl) {
                               const svgData = new XMLSerializer().serializeToString(svgEl);
                               navigator.clipboard.writeText(svgData);
                               setCopied(true);
                               setTimeout(() => setCopied(false), 2000);
                             }
                           }}
                           className="flex items-center gap-2 px-4 py-2 bg-input border border-main rounded-xl text-[10px] font-black uppercase tracking-widest text-muted hover:text-main transition-all"
                         >
                           <Copy className="w-3.5 h-3.5" /> Copy QR
                         </button>
                       </div>
                    </div>
                 </div>
               )}
            </div>
          )}

          {mode === 'IMAGE' && (
            <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
               <div className="p-6 bg-input/20 border border-main rounded-[2.5rem] space-y-4">
                 <h4 className="text-[10px] font-black text-main uppercase tracking-widest flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-blue-600" /> Export Configuration
                 </h4>
                 <div className="flex flex-wrap gap-6 pt-2">
                    <label className="flex items-center gap-3 cursor-pointer group">
                       <input 
                        type="checkbox" 
                        checked={selectedItems.length > 0} 
                        onChange={() => setSelectedItems(selectedItems.length > 0 ? [] : ticket.checklist?.map(i => i._id) || [])} 
                        className="w-5 h-5 rounded-lg border-main text-blue-600 focus:ring-blue-500 bg-input transition-all" 
                       />
                       <span className="text-xs font-bold text-main tracking-tight group-hover:text-blue-500 transition-colors">Include Checklist</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer group">
                       <input 
                        type="checkbox" 
                        defaultChecked={!!ticket.description}
                        id="include-desc"
                        className="w-5 h-5 rounded-lg border-main text-blue-600 focus:ring-blue-500 bg-input transition-all" 
                       />
                       <span className="text-xs font-bold text-main tracking-tight group-hover:text-blue-500 transition-colors">Include Description</span>
                    </label>
                 </div>
               </div>
 
               {!previewImage ? (
                 <div className="space-y-8">
                    {/* VISIBLE PREVIEW (NOT THE CAPTURE TARGET) */}
                    <div className="flex flex-col items-center">
                       <div className="relative group rounded-[3rem] overflow-hidden border border-main shadow-2xl scale-[0.8] origin-top bg-card w-full max-w-[500px] mb-[-40px]">
                          {/* REAL CAPTURE TARGET (Styled for Image) */}
                          <div 
                            ref={captureCardRef}
                            className="p-16 bg-white w-[600px] text-slate-900 border-[24px] border-slate-50"
                          >
                             <div className="space-y-12">
                                <div className="flex justify-between items-start">
                                   <div className={cn("px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] border shadow-sm", PRIORITY_THEMES[ticket.priority] || PRIORITY_THEMES.MEDIUM)}>
                                      {ticket.priority} PRIORITY
                                   </div>
                                   <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 bg-blue-600 rounded-xl shadow-lg shadow-blue-500/20" />
                                      <span className="text-lg font-black text-slate-950 uppercase tracking-[0.2em]">Infino</span>
                                   </div>
                                </div>
 
                                <div className="space-y-4">
                                   <p className="text-[11px] font-black text-blue-600 uppercase tracking-[0.3em] opacity-60">Ticket Report</p>
                                   <h2 className="text-4xl font-black text-slate-950 leading-[1.15] tracking-tight">{ticket.title}</h2>
                                   <div className="flex items-center gap-4 mt-2">
                                     <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">ID: INF-{ticket._id.substring(0, 8).toUpperCase()}</span>
                                     <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] flex items-center gap-1">
                                       <Clock className="w-3 h-3" /> {format(new Date(ticket.createdAt), 'MMM d, yyyy')}
                                     </span>
                                   </div>
                                </div>

                                {ticket.description && document.getElementById('include-desc') && (document.getElementById('include-desc') as HTMLInputElement).checked && (
                                  <div className="space-y-3 pt-4 border-t border-slate-100">
                                     <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Description</h4>
                                     <p className="text-base font-bold text-slate-600 leading-relaxed tracking-tight">{ticket.description}</p>
                                  </div>
                                )}
 
                                {selectedItems.length > 0 && (
                                  <div className="space-y-8 pt-6 border-t border-slate-100">
                                     <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.25em] flex items-center gap-3">
                                        <CheckCircle2 className="w-5 h-5 text-blue-600" /> Checklist Items
                                     </h4>
                                     <div className="space-y-6">
                                        {ticket.checklist?.filter(i => selectedItems.includes(i._id)).map(item => (
                                          <div key={item._id} className="flex items-start gap-6">
                                             <div className={cn("mt-1 w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 transition-all", item.isDone ? "bg-emerald-500 border-emerald-500 shadow-xl shadow-emerald-200" : "bg-slate-50 border-slate-200 shadow-sm")}>
                                                {item.isDone && <Check className="w-5 h-5 text-white stroke-[4]" />}
                                             </div>
                                             <span className={cn("text-[18px] font-bold leading-tight tracking-tight pt-0.5", item.isDone ? "text-slate-300 line-through" : "text-slate-800")}>
                                                {item.title}
                                             </span>
                                          </div>
                                        ))}
                                     </div>
                                  </div>
                                )}
 
                                <div className="pt-16 flex justify-between items-end border-t border-slate-100">
                                   <div className="space-y-2">
                                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Generated By</p>
                                      <div className="flex items-center gap-3">
                                         <div className="w-10 h-10 bg-slate-950 rounded-full flex items-center justify-center text-xs font-black text-white italic">INF</div>
                                         <p className="text-sm font-black text-slate-950 uppercase">Infino</p>
                                      </div>
                                   </div>
                                   <div className="flex flex-col items-end gap-2">
                                      <p className="text-xs font-black text-slate-900 uppercase">{format(new Date(), 'MMMM dd, yyyy')}</p>
                                      <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest italic">View Only</p>
                                   </div>
                                </div>
                             </div>
                          </div>
                          
                          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500">
                             <button 
                               onClick={generateImage}
                               disabled={isCapturing}
                               className="bg-white text-slate-950 h-20 px-12 rounded-[2rem] text-xs font-black uppercase tracking-[0.3em] shadow-2xl flex items-center gap-4 hover:bg-blue-600 hover:text-white transition-all transform hover:scale-105 active:scale-95 disabled:scale-100 disabled:opacity-50"
                             >
                               {isCapturing ? <Zap className="w-6 h-6 animate-spin text-blue-600" /> : <ImageIcon className="w-6 h-6" />}
                               {isCapturing ? 'Creating Snapshot...' : 'Create View-Only Snapshot'}
                             </button>
                             <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mt-4">High Resolution Export • View Only</p>
                          </div>
                       </div>
                    </div>
                 </div>
               ) : (
                 <div className="space-y-8 animate-in zoom-in-95 duration-500">
                    <div className="relative group rounded-[2.5rem] overflow-hidden border-8 border-input shadow-2xl">
                       <img src={previewImage} alt="Preview" className="w-full h-auto" />
                       <div className="absolute top-6 right-6 flex gap-3">
                          <button onClick={handleDownload} className="w-14 h-14 bg-white/90 backdrop-blur-md text-blue-600 rounded-2xl shadow-xl flex items-center justify-center hover:scale-110 transition-all border border-white/40 active:scale-95">
                             <Download className="w-7 h-7" />
                          </button>
                          <button onClick={() => setPreviewImage(null)} className="w-14 h-14 bg-red-500/90 backdrop-blur-md text-white rounded-2xl shadow-xl flex items-center justify-center hover:scale-110 transition-all active:scale-95">
                             <X className="w-7 h-7" />
                          </button>
                       </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                       <button onClick={handleDownload} className="h-14 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 hover:bg-blue-700 transition-all">
                          <Download className="w-4 h-4" /> Download
                       </button>
                        <button onClick={handleCopyImageToClipboard} className={cn("h-14 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-all", copied ? "bg-emerald-500 text-white" : "bg-card text-main border border-main hover:bg-input")}>{copied ? <ClipboardCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? "Image Copied" : "Copy Image"}</button>
                       <button onClick={() => { const text = `Check out this ticket: ${ticket.title}`; window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank'); }} className="h-14 bg-[#25D366]/10 text-[#25D366] rounded-2xl border border-[#25D366]/20 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#25D366]/20 transition-all">
                          <MessageCircle className="w-4 h-4" /> WhatsApp
                       </button>
                       <button onClick={handleEmailShare} className="h-14 bg-indigo-500/10 text-indigo-500 rounded-2xl border border-indigo-500/20 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-500/20 transition-all">
                          <Mail className="w-4 h-4" /> Email
                       </button>
                    </div>
                 </div>
               )}
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="px-10 py-8 border-t border-main bg-input/10 flex justify-between items-center shrink-0">
           <div className="flex items-center gap-3 text-[10px] font-black text-muted uppercase tracking-widest">
              <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full shadow-[0_0_12px_rgba(16,185,129,0.5)]" />
              Ticket ID: INF-{ticket._id.substring(0, 8).toUpperCase()}
           </div>
           <p className="text-[10px] font-black text-muted/40 uppercase tracking-[0.2em] italic">Infino Secure Share</p>
        </div>
      </div>
    </div>
  );
};
