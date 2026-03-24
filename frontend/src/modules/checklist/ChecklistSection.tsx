import type { IChecklistItem as ChecklistItem } from '../../types';
import { updateTicket } from '../../services/ticket.service';

interface Props {
  ticketId: string;
  checklist: ChecklistItem[];
  onUpdate: (newChecklist: ChecklistItem[]) => void;
}

export const ChecklistSection = ({ ticketId, checklist, onUpdate }: Props) => {
  const toggleItem = async (itemId: string) => {
    const updated = checklist.map(c => 
      c._id === itemId ? { ...c, isDone: !c.isDone } : c
    );
    onUpdate(updated); // optimistic UI
    try {
      await updateTicket(ticketId, { checklist: updated });
    } catch {
      onUpdate(checklist); // revert
    }
  };

  const completedCount = checklist.filter(c => c.isDone).length;

  return (
    <div className="flex flex-col gap-2 mt-4 border-t pt-4">
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-semibold text-gray-700">Checklist</h3>
        <span className="text-xs bg-blue-50 text-blue-600 px-2 py-1 rounded border">
          {completedCount} / {checklist.length}
        </span>
      </div>
      
      {checklist.map(item => (
        <div key={item._id} className="flex items-center gap-3">
          <input 
            type="checkbox" 
            checked={item.isDone} 
            onChange={() => toggleItem(item._id)} 
            className="w-4 h-4 text-blue-600 rounded"
          />
          <span className={`text-sm ${item.isDone ? 'line-through text-gray-400' : 'text-gray-700'}`}>
            {item.title}
          </span>
        </div>
      ))}
    </div>
  );
};
