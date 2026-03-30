import { useState } from 'react';
import { Plus, MoreHorizontal, Trash2, Edit2 } from 'lucide-react';
import { TicketCard } from './TicketCard';
import { updateTicket } from '../services/ticket.service';

interface Props {
  id: string;
  status: string;
  tickets: any[];
  onRefresh: () => void;
  onTicketClick?: (id: string | null) => void;
  onAddTicket?: (status: string) => void;
  onDeleteColumn?: (id: string) => void;
  onRenameColumn?: (id: string, name: string) => void;
}

export const KanbanColumn = ({ id, status, tickets, onRefresh, onTicketClick, onAddTicket, onDeleteColumn, onRenameColumn }: Props) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(status);
  const [showMenu, setShowMenu] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const ticketId = e.dataTransfer.getData('ticketId');
    if (ticketId) {
      await updateTicket(ticketId, { status });
      onRefresh();
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setIsDragOver(true);
  };

  const handleDragLeave = () => setIsDragOver(false);

  const handleRename = () => {
    if (editedName.trim() && editedName !== status) {
      onRenameColumn?.(id, editedName.trim().toUpperCase());
    }
    setIsEditing(false);
  };

  return (
    <div 
      onDrop={handleDrop} 
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={`flex flex-col h-full rounded-2xl w-[260px] min-w-[260px] transition-all duration-200 ${
        isDragOver 
          ? 'bg-[#005bc4]/5 dark:bg-[#005bc4]/10 border-2 border-dashed border-[#005bc4]/30' 
          : 'bg-[#f0f4f7] dark:bg-[#161b22] border border-[#eaeff2] dark:border-slate-800'
      }`}
    >
      {/* Column Header */}
      <div className="px-5 pt-5 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-2 h-2 rounded-full bg-[#005bc4]" />
          {isEditing ? (
            <input 
              autoFocus
              className="bg-white dark:bg-[#0f1419] border border-[#005bc4] rounded-lg px-3 py-1.5 text-xs font-semibold text-[#2c3437] dark:text-white w-full focus:outline-none"
              value={editedName}
              onChange={e => setEditedName(e.target.value)}
              onBlur={handleRename}
              onKeyDown={e => e.key === 'Enter' && handleRename()}
            />
          ) : (
            <h2 
              onClick={() => setIsEditing(true)}
              className="text-xs font-bold text-[#2c3437] dark:text-slate-200 uppercase tracking-wider truncate cursor-text hover:text-[#005bc4] transition-colors"
            >
              {status}
            </h2>
          )}
          <span className="px-2 py-0.5 bg-[#2c3437] dark:bg-[#005bc4] text-white text-[10px] font-bold rounded-md min-w-[22px] text-center">
            {tickets.length}
          </span>
        </div>
        
        <div className="flex items-center gap-1.5 ml-2">
          <button 
            onClick={() => onAddTicket?.(status)}
            className="p-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-lg text-[#acb3b7] hover:text-[#005bc4] transition-all border border-transparent hover:border-[#eaeff2] dark:hover:border-slate-700"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
           
          <div className="relative">
            <button 
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-lg text-[#acb3b7] hover:text-[#596064] transition-all"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            
            {showMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-[#1c2128] border border-[#e3e9ed] dark:border-slate-700 rounded-xl shadow-xl z-50 p-1.5 overflow-hidden">
                  <button 
                    onClick={() => { setIsEditing(true); setShowMenu(false); }}
                    className="w-full text-left px-3 py-2.5 text-xs font-semibold text-[#2c3437] dark:text-slate-300 hover:bg-[#f0f4f7] dark:hover:bg-slate-700 rounded-lg transition-all flex items-center gap-2.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Rename Column
                  </button>
                  <div className="h-px bg-[#eaeff2] dark:bg-slate-700 my-1" />
                  <button 
                    onClick={() => { onDeleteColumn?.(id); setShowMenu(false); }}
                    className="w-full text-left px-3 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-all flex items-center gap-2.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Column
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tickets Area */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-20 custom-scrollbar min-h-[150px]">
        {tickets.map(ticket => (
          <TicketCard 
            key={ticket._id} 
            ticket={ticket} 
            onClick={() => onTicketClick?.(ticket._id)}
          />
        ))}
        
        {tickets.length === 0 && (
          <div 
            className="h-32 border-2 border-dashed border-[#dce4e8] dark:border-slate-700 rounded-xl flex flex-col items-center justify-center gap-2 text-[#dce4e8] dark:text-slate-700 transition-all hover:border-[#005bc4]/30 cursor-pointer"
            onClick={() => onAddTicket?.(status)}
          >
            <Plus className="w-5 h-5" />
            <p className="text-[11px] font-medium text-[#acb3b7]">Drop or add task</p>
          </div>
        )}
      </div>
      
      {/* Bottom Add Button */}
      <div className="px-4 pb-4 opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          onClick={() => onAddTicket?.(status)}
          className="w-full py-3 bg-white/80 dark:bg-[#1c2128]/80 border border-[#eaeff2] dark:border-slate-700 rounded-xl text-xs font-semibold text-[#596064] hover:text-[#005bc4] hover:border-[#005bc4]/30 transition-all flex items-center justify-center gap-2"
        >
          <Plus className="w-3.5 h-3.5" /> Add Task
        </button>
      </div>
    </div>
  );
};
