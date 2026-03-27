import { X, AlertTriangle, ArrowRight } from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
  loading?: boolean;
}

export const ConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'danger',
  loading = false,
}: ConfirmationModalProps) => {
  if (!isOpen) return null;

  const typeConfig = {
    danger: {
      icon: AlertTriangle,
      color: 'text-red-500',
      bg: 'bg-red-500/10',
      border: 'border-red-500/20',
      button: 'bg-red-600 hover:bg-red-700 shadow-red-500/20',
    },
    warning: {
      icon: AlertTriangle,
      color: 'text-amber-500',
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
      button: 'bg-amber-600 hover:bg-amber-700 shadow-amber-500/20',
    },
    info: {
      icon: AlertTriangle,
      color: 'text-blue-500',
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/20',
      button: 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20',
    },
  };

  const { icon: Icon, color, bg, border, button } = typeConfig[type];

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-6 animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
      
      <div className="relative w-full max-w-md bg-card rounded-[2.5rem] shadow-2xl border border-main overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-5 duration-300">
        
        <div className="p-8 space-y-6">
          <div className="flex items-start justify-between">
            <div className={`w-14 h-14 ${bg} ${border} border rounded-2xl flex items-center justify-center ${color} shadow-inner`}>
              <Icon className="w-7 h-7" />
            </div>
            <button 
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-input border border-main flex items-center justify-center text-muted hover:text-main hover:border-accent transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-2">
            <h3 className="text-xl font-black text-main uppercase tracking-tight leading-none">{title}</h3>
            <p className="text-[13px] font-bold text-muted leading-relaxed uppercase tracking-tight opacity-70">
              {message}
            </p>
          </div>

          <div className="flex gap-4 pt-4 border-t border-main">
            <button 
              onClick={onClose}
              disabled={loading}
              className="flex-1 h-12 bg-input border border-main text-muted text-[10px] font-black uppercase tracking-[0.2em] rounded-xl transition-all hover:bg-card active:scale-95"
            >
              {cancelText}
            </button>
            <button 
              onClick={onConfirm}
              disabled={loading}
              className={`flex-[1.5] h-12 ${button} text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 shadow-xl`}
            >
              {loading ? (
                <div className="size-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  {confirmText}
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
