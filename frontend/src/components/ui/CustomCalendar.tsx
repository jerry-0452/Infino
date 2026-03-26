import React, { useState } from 'react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  isSameDay, 
  addDays, 
  isToday,
  isPast
} from 'date-fns';
import { ChevronLeft, ChevronRight, ChevronDown, Calendar as CalendarIcon } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface CustomCalendarProps {
  selectedDate: string; // ISO or YYYY-MM-DD
  onSelect: (date: string) => void;
  onClose?: () => void;
  className?: string;
}

export const CustomCalendar: React.FC<CustomCalendarProps> = ({ selectedDate, onSelect, onClose, className }) => {
  const [currentMonth, setCurrentMonth] = useState(selectedDate ? new Date(selectedDate) : new Date());
  const selected = selectedDate ? new Date(selectedDate) : null;

  const [showMonthDropdown, setShowMonthDropdown] = useState(false);
  const [showYearDropdown, setShowYearDropdown] = useState(false);

  const renderHeader = () => {
    const years = Array.from({ length: 111 }, (_, i) => 2040 - i);
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    return (
      <div 
        className="flex items-center justify-between px-3 py-3 border-b border-main bg-input/20 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          {/* Month Custom Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setShowMonthDropdown(!showMonthDropdown); setShowYearDropdown(false); }}
              className="flex items-center gap-1 bg-input border border-main rounded-md px-2 py-1 text-[10px] font-black uppercase tracking-wider text-main hover:border-blue-500 transition-all shadow-sm"
            >
              {months[currentMonth.getMonth()].substring(0, 3)}
              <ChevronDown className="w-2.5 h-2.5 text-muted" />
            </button>
            {showMonthDropdown && (
              <div className="absolute top-full left-0 mt-1 w-32 bg-card border border-main rounded-xl shadow-2xl z-[400] overflow-hidden p-1">
                <div className="max-h-60 overflow-y-auto custom-scrollbar">
                  {months.map((m, i) => (
                    <button
                      key={m}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const newDate = new Date(currentMonth);
                        newDate.setMonth(i);
                        setCurrentMonth(newDate);
                        setShowMonthDropdown(false);
                      }}
                      className={cn(
                        "w-full px-3 py-2 text-left text-[10px] font-bold uppercase rounded-lg transition-all",
                        currentMonth.getMonth() === i ? "bg-blue-600 text-white" : "text-main hover:bg-input"
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Year Custom Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setShowYearDropdown(!showYearDropdown); setShowMonthDropdown(false); }}
              className="flex items-center gap-1 bg-input border border-main rounded-md px-2 py-1 text-[10px] font-black uppercase tracking-wider text-main hover:border-blue-500 transition-all shadow-sm"
            >
              {currentMonth.getFullYear()}
              <ChevronDown className="w-2.5 h-2.5 text-muted" />
            </button>
            {showYearDropdown && (
              <div className="absolute top-full left-0 mt-1 w-24 bg-card border border-main rounded-xl shadow-2xl z-[400] overflow-hidden p-1">
                <div className="max-h-60 overflow-y-auto custom-scrollbar">
                  {years.map(y => (
                    <button
                      key={y}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const newDate = new Date(currentMonth);
                        newDate.setFullYear(y);
                        setCurrentMonth(newDate);
                        setShowYearDropdown(false);
                      }}
                      className={cn(
                        "w-full px-3 py-2 text-left text-[10px] font-bold rounded-lg transition-all",
                        currentMonth.getFullYear() === y ? "bg-blue-600 text-white" : "text-main hover:bg-input"
                      )}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={(e) => { 
              e.preventDefault(); 
              e.stopPropagation(); 
              setShowMonthDropdown(false);
              setShowYearDropdown(false);
              setCurrentMonth(subMonths(currentMonth, 1)); 
            }}
            className="p-1.5 hover:bg-input rounded-lg text-muted transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => { 
              e.preventDefault(); 
              e.stopPropagation(); 
              setShowMonthDropdown(false);
              setShowYearDropdown(false);
              setCurrentMonth(addMonths(currentMonth, 1)); 
            }}
            className="p-1.5 hover:bg-input rounded-lg text-muted transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  const renderDays = () => {
    const days = [];
    const dateNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 0; i < 7; i++) {
      days.push(
        <div key={i} className="text-[10px] font-black text-muted uppercase tracking-widest text-center py-2">
          {dateNames[i]}
        </div>
      );
    }

    return <div className="grid grid-cols-7" onClick={(e) => e.stopPropagation()}>{days}</div>;
  };

  const renderCells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const rows = [];
    let days = [];
    let day = startDate;
    let formattedDate = "";

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        formattedDate = format(day, 'd');
        const cloneDay = day;
        const isSelected = selected && isSameDay(day, selected);
        const isCurrentMonth = isSameMonth(day, monthStart);
        const isCurrentlyToday = isToday(day);
        const isPastDay = isPast(day) && !isCurrentlyToday;

        days.push(
          <button
            key={day.toString()}
            type="button"
            disabled={isPastDay}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSelect(format(cloneDay, 'yyyy-MM-dd'));
              if (onClose) onClose();
            }}
            className={cn(
              "relative h-10 w-full flex items-center justify-center text-xs font-bold transition-all rounded-xl",
              !isCurrentMonth ? "text-slate-300 dark:text-slate-700 pointer-events-none opacity-0" : "text-main hover:bg-blue-50 dark:hover:bg-blue-900/30",
              isSelected && "bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-500/20",
              isCurrentlyToday && !isSelected && "text-blue-600 after:absolute after:bottom-1.5 after:w-1 after:h-1 after:bg-blue-600 after:rounded-full",
              isPastDay && "text-muted/30 cursor-not-allowed hover:bg-transparent"
            )}
          >
            <span>{formattedDate}</span>
          </button>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div className="grid grid-cols-7 gap-1" key={day.toString()}>
          {days}
        </div>
      );
      days = [];
    }
    return <div className="p-2 space-y-1" onClick={(e) => e.stopPropagation()}>{rows}</div>;
  };

  return (
    <div 
      className={cn("w-72 bg-card border border-main rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200 z-[300]", className)}
      onClick={(e) => e.stopPropagation()}
    >
      {renderHeader()}
      {renderDays()}
      {renderCells()}
      <div className="px-4 py-3 bg-input border-t border-main flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
         <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSelect(format(new Date(), 'yyyy-MM-dd')); if (onClose) onClose(); }}
            className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline"
         >
            Today
         </button>
         {onClose && (
            <button
               type="button"
               onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }}
               className="text-[10px] font-black text-muted uppercase tracking-widest hover:text-main transition-colors"
            >
               Close
            </button>
         )}
      </div>
    </div>
  );
};

export const CustomDatePicker: React.FC<{
  value: string;
  onChange: (date: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}> = ({ value, onChange, label, placeholder = "Select Date", className }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className={cn("space-y-1.5 relative", className)} ref={containerRef}>
      <label className="text-[10px] font-black uppercase tracking-widest text-muted ml-1">{label}</label>
      <div className="relative group">
        <button
          type="button"
          data-picker-trigger="date"
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "w-full h-12 bg-input border border-main rounded-2xl px-4 flex items-center justify-between text-xs font-bold transition-all focus:outline-none focus:border-blue-500",
            value ? "text-main" : "text-slate-400"
          )}
        >
          <span>{value ? format(new Date(value), 'PPP') : placeholder}</span>
          <CalendarIcon className="w-4 h-4 text-muted group-hover:text-blue-500 transition-colors" />
        </button>

        {isOpen && (
          <div className="absolute top-full right-0 mt-2 z-[300]" data-picker-dropdown="date">
             <CustomCalendar 
                selectedDate={value} 
                onSelect={onChange} 
                onClose={() => setIsOpen(false)} 
             />
          </div>
        )}
      </div>
    </div>
  );
};
