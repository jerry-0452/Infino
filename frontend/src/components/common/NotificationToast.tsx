import React, { useEffect, useState } from 'react';
import { Bell, X, ArrowRight, ShieldCheck, MessageCircle, AlertCircle } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface ToastMessage {
  id: string;
  type: string;
  title: string;
  message: string;
  timestamp: Date;
}

interface NotificationToastProps {
  toast: ToastMessage;
  onClose: (id: string) => void;
}

const TYPE_CONFIG: Record<string, { icon: any, color: string, bg: string, border: string, titleColor: string }> = {
  'ASSIGNMENT': { 
    icon: ShieldCheck, 
    color: 'text-blue-500', 
    bg: 'bg-blue-500/10', 
    border: 'border-blue-500/20',
    titleColor: 'text-blue-600 dark:text-blue-400'
  },
  'COMMENT': { 
    icon: MessageCircle, 
    color: 'text-emerald-500', 
    bg: 'bg-emerald-500/10', 
    border: 'border-emerald-500/20',
    titleColor: 'text-emerald-600 dark:text-emerald-400'
  },
  'STATUS_CHANGE': { 
    icon: ArrowRight, 
    color: 'text-amber-500', 
    bg: 'bg-amber-500/10', 
    border: 'border-amber-500/20',
    titleColor: 'text-amber-600 dark:text-amber-400'
  },
  'URGENT': { 
    icon: AlertCircle, 
    color: 'text-red-500', 
    bg: 'bg-red-500/10', 
    border: 'border-red-500/20',
    titleColor: 'text-red-600 dark:text-red-400'
  },
  'success': { 
    icon: ShieldCheck, 
    color: 'text-emerald-500', 
    bg: 'bg-emerald-500/10', 
    border: 'border-emerald-500/20',
    titleColor: 'text-emerald-600 dark:text-emerald-400'
  },
  'error': { 
    icon: AlertCircle, 
    color: 'text-red-500', 
    bg: 'bg-red-500/10', 
    border: 'border-red-500/20',
    titleColor: 'text-red-600 dark:text-red-400'
  },
  'warning': { 
    icon: AlertCircle, 
    color: 'text-amber-500', 
    bg: 'bg-amber-500/10', 
    border: 'border-amber-500/20',
    titleColor: 'text-amber-600 dark:text-amber-400'
  },
  'info': { 
    icon: Bell, 
    color: 'text-blue-500', 
    bg: 'bg-blue-500/10', 
    border: 'border-blue-500/20',
    titleColor: 'text-blue-600 dark:text-blue-400'
  },
  'DEFAULT': { 
    icon: Bell, 
    color: 'text-slate-500', 
    bg: 'bg-slate-500/10', 
    border: 'border-slate-500/20',
    titleColor: 'text-slate-600 dark:text-slate-400'
  }
};

export const NotificationToast: React.FC<NotificationToastProps> = ({ toast, onClose }) => {
  const [isVisible, setIsVisible] = useState(false);
  const config = TYPE_CONFIG[toast.type] || TYPE_CONFIG['DEFAULT'];
  const Icon = config.icon;

  useEffect(() => {
    setIsVisible(true);
    const timer = setTimeout(() => {
      handleClose();
    }, 6000);
    return () => clearTimeout(timer);
  }, []);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => onClose(toast.id), 300);
  };

  return (
    <div 
      className={cn(
        "w-[340px] bg-white dark:bg-slate-900 backdrop-blur-xl border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl overflow-hidden transition-all duration-500 ease-out transform",
        isVisible ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
      )}
    >
      <div className="p-5 flex gap-4">
        <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border", config.bg, config.border, config.color)}>
          <Icon className="w-6 h-6" />
        </div>
        
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-2">
            <span className={cn("text-[10px] font-black uppercase tracking-[0.2em] leading-none", config.titleColor)}>
              {toast.title || 'Infino'}
            </span>
            <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Just now</span>
          </div>
          <p className="text-xs font-bold text-slate-800 dark:text-white mt-1.5 leading-relaxed line-clamp-2">
            {toast.message}
          </p>
        </div>

        <button 
          onClick={handleClose}
          className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      
      {/* Progress bar animation */}
      <div className="h-[2px] w-full bg-input">
        <div 
          className={cn("h-full transition-all duration-[6000ms] ease-linear", config.color.replace('text-', 'bg-'))}
          style={{ width: isVisible ? '0%' : '100%' }}
        />
      </div>
    </div>
  );
};

export const NotificationContainer: React.FC<{ toasts: ToastMessage[], removeToast: (id: string) => void }> = ({ toasts, removeToast }) => {
  return (
    <div className="fixed bottom-6 right-6 z-[999] flex flex-col gap-4 pointer-events-none">
      {toasts.map(toast => (
        <div key={toast.id} className="pointer-events-auto">
          <NotificationToast toast={toast} onClose={removeToast} />
        </div>
      ))}
    </div>
  );
};
