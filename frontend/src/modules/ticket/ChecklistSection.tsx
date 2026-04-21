import React, { useState, useRef } from 'react';
import { CheckCircle2, Trash2, Plus, UserPlus, Check, Bold, Highlighter, Heading1, Heading2, GripVertical } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useAuthStore } from '../../store/authStore';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Helper function to parse and render formatted text
// Supports: **bold**, ==highlight==, # Heading 1, ## Heading 2
const renderFormattedText = (text: string, baseClass: string = '') => {
  // Check for heading at start of line
  const isH1 = text.trim().startsWith('# ');
  const isH2 = text.trim().startsWith('## ');
  
  let content = text;
  let headingClass = '';
  
  if (isH2) {
    content = text.replace(/^##\s*/, '');
    headingClass = 'text-base font-black';
  } else if (isH1) {
    content = text.replace(/^#\s*/, '');
    headingClass = 'text-lg font-black';
  }
  
  // Parse bold and highlight
  const parts: React.ReactNode[] = [];
  let remaining = content;
  let key = 0;
  
  while (remaining.length > 0) {
    // Find bold **text**
    const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
    // Find highlight ==text==
    const highlightMatch = remaining.match(/==(.+?)==/);
    
    let firstMatch: { type: 'bold' | 'highlight'; index: number; match: RegExpMatchArray } | null = null;
    
    if (boldMatch && boldMatch.index !== undefined) {
      firstMatch = { type: 'bold', index: boldMatch.index, match: boldMatch };
    }
    if (highlightMatch && highlightMatch.index !== undefined) {
      if (!firstMatch || highlightMatch.index < firstMatch.index) {
        firstMatch = { type: 'highlight', index: highlightMatch.index, match: highlightMatch };
      }
    }
    
    if (firstMatch) {
      // Add text before the match
      if (firstMatch.index > 0) {
        parts.push(<span key={key++}>{remaining.slice(0, firstMatch.index)}</span>);
      }
      
      // Add formatted text
      if (firstMatch.type === 'bold') {
        parts.push(<strong key={key++} className="font-black">{firstMatch.match[1]}</strong>);
      } else {
        parts.push(<mark key={key++} className="bg-yellow-300/50 dark:bg-yellow-500/30 px-1 rounded">{firstMatch.match[1]}</mark>);
      }
      
      remaining = remaining.slice(firstMatch.index + firstMatch.match[0].length);
    } else {
      parts.push(<span key={key++}>{remaining}</span>);
      break;
    }
  }
  
  return <span className={cn(baseClass, headingClass)}>{parts}</span>;
};

interface ChecklistSectionProps {
  ticket: any;
  progress: number;
  editingChecklistItem: string | null;
  setEditingChecklistItem: (id: string | null) => void;
  editChecklistValue: string;
  setEditChecklistValue: (v: string) => void;
  isAddingItem: boolean;
  setIsAddingItem: (v: boolean) => void;
  newChecklistItem: string;
  setNewChecklistItem: (v: string) => void;
  handleToggleChecklist: (id: string, done: boolean) => void;
  handleRenameChecklistItem: (id: string) => void;
  handleDeleteChecklistItem: (id: string) => void;
  handleAddChecklistItem: (e?: any) => void;
  handleAssignChecklistItem: (itemId: string, assignedUsers: string[]) => void;
  appendChecklistSubpoint: (val: string) => string;
  members: any[];
  onReorderChecklist?: (orderedIds: string[]) => void;
  canModify?: boolean;
}

// Sortable checklist item wrapper
const SortableChecklistItem = ({
  item,
  index,
  isAssignedToMe,
  assignedMembers,
  editingChecklistItem,
  setEditingChecklistItem,
  editChecklistValue,
  setEditChecklistValue,
  handleToggleChecklist,
  handleRenameChecklistItem,
  handleDeleteChecklistItem,
  handleAssignChecklistItem,
  assignDropdownId,
  setAssignDropdownId,
  members,
  insertFormatting,
  textareaRef,
  appendChecklistSubpoint,
  canModify,
}: any) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 999 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative flex items-start gap-3 p-4 rounded-2xl hover:bg-input/40 transition-all",
        isAssignedToMe
          ? "bg-blue-500/10 border-2 border-blue-500/30 shadow-lg shadow-blue-500/5"
          : "bg-input/20 border border-main",
        isDragging && "ring-2 ring-blue-500 shadow-2xl"
      )}
    >
      {/* Drag handle */}
      {canModify && (
        <div
          {...attributes}
          {...listeners}
          className="mt-1 cursor-grab active:cursor-grabbing p-0.5 rounded hover:bg-input text-muted/40 hover:text-muted transition-colors touch-none"
          title="Drag to reorder"
        >
          <GripVertical className="w-4 h-4" />
        </div>
      )}

      {/* Serial number */}
      <div className="mt-1 w-6 h-6 rounded-lg bg-input border border-main flex items-center justify-center shrink-0">
        <span className="text-[10px] font-black text-muted">{index + 1}</span>
      </div>

      <button
        disabled={!canModify}
        onClick={() => handleToggleChecklist(item._id, item.isDone)}
        className={cn(
          "mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all shadow-sm shrink-0",
          !canModify && "cursor-not-allowed opacity-80",
          item.isDone
            ? "bg-blue-600 border-blue-600 scale-110"
            : isAssignedToMe
            ? "bg-blue-500/20 border-blue-500 hover:border-blue-600"
            : "bg-input border-main hover:border-blue-500/50"
        )}
      >
        {item.isDone && <CheckCircle2 className="w-4 h-4 text-white" />}
      </button>

      <div className="flex-1 min-w-0">
        {editingChecklistItem === item._id ? (
          <div className="space-y-2">
            {/* Formatting Toolbar */}
            <div className="flex items-center gap-1 p-1 bg-card border border-main rounded-lg w-fit" data-toolbar>
              <button
                type="button"
                onClick={() => insertFormatting('bold', setEditChecklistValue, editChecklistValue)}
                className="p-1.5 hover:bg-input rounded text-muted hover:text-main transition-colors"
                title="Bold (**text**)"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertFormatting('highlight', setEditChecklistValue, editChecklistValue)}
                className="p-1.5 hover:bg-input rounded text-muted hover:text-yellow-500 transition-colors"
                title="Highlight (==text==)"
              >
                <Highlighter className="w-3.5 h-3.5" />
              </button>
              <div className="w-px h-4 bg-main mx-1" />
              <button
                type="button"
                onClick={() => insertFormatting('h1', setEditChecklistValue, editChecklistValue)}
                className="p-1.5 hover:bg-input rounded text-muted hover:text-main transition-colors"
                title="Heading 1 (# text)"
              >
                <Heading1 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertFormatting('h2', setEditChecklistValue, editChecklistValue)}
                className="p-1.5 hover:bg-input rounded text-muted hover:text-main transition-colors"
                title="Heading 2 (## text)"
              >
                <Heading2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <textarea
              ref={textareaRef}
              className="w-full bg-input border border-blue-500 rounded-lg px-3 py-2 text-sm font-bold text-main outline-none resize-none min-h-[80px] leading-relaxed"
              autoFocus
              rows={3}
              value={editChecklistValue}
              onChange={e => setEditChecklistValue(e.target.value)}
              onBlur={(e) => {
                // Don't blur if clicking on toolbar buttons
                if (e.relatedTarget?.closest('[data-toolbar]')) return;
                handleRenameChecklistItem(item._id);
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleRenameChecklistItem(item._id);
                } else if (e.key === 'Enter' && e.shiftKey) {
                  e.preventDefault();
                  setEditChecklistValue(appendChecklistSubpoint(editChecklistValue));
                }
              }}
              placeholder="Press Shift+Enter to add sub-points. Use toolbar for formatting."
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <div
              onClick={() => { if (canModify) { setEditingChecklistItem(item._id); setEditChecklistValue(item.title); } }}
              className={cn("text-sm font-bold transition-all whitespace-pre-wrap leading-relaxed", canModify ? "cursor-text" : "cursor-default", item.isDone ? "text-muted line-through opacity-50" : isAssignedToMe ? "text-blue-600" : "text-main")}
            >
              {item.title.split('\n').map((line: string, idx: number) => {
                const isSubPoint = line.trim().match(/^[a-z]\./i);
                return (
                  <div key={idx} className={cn(isSubPoint ? "pl-4 text-xs font-medium text-muted/80 mt-0.5" : "")}>
                    {line ? renderFormattedText(line) : '\u00A0'}
                  </div>
                );
              })}
            </div>
            {assignedMembers.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {assignedMembers.map((member: any) => (
                  <div key={member._id} className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20">
                    <div className="w-4 h-4 rounded-full bg-blue-600 flex items-center justify-center text-[9px] font-bold text-white">
                      {member.firstName?.[0]}{member.lastName?.[0]}
                    </div>
                    <span className="text-[10px] font-semibold text-blue-600">{member.firstName} {member.lastName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {canModify && (
        <div className="opacity-0 group-hover:opacity-100 flex items-center justify-end shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setAssignDropdownId(assignDropdownId === item._id ? null : item._id); }}
              className={cn("p-1.5 rounded-lg transition-all active:scale-90", item.assignedUsers?.length > 0 ? "text-blue-500 hover:bg-blue-500/10" : "text-muted hover:text-blue-500 hover:bg-blue-500/10")}
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
            {assignDropdownId === item._id && (
              <div className="absolute right-0 top-full mt-2 w-48 bg-card border border-main rounded-lg shadow-xl z-50 p-2 py-2 flex flex-col gap-1 max-h-[240px] overflow-y-auto custom-scrollbar">
                <p className="text-[9px] font-black uppercase tracking-widest text-muted px-2 pb-1 border-b border-main mb-1">Assign Members</p>
                {members.map((m: any) => {
                    const isSelected = (item.assignedUsers || []).includes(String(m._id));
                    return (
                      <label key={m._id} className="flex items-center gap-3 px-2 py-1.5 hover:bg-input rounded cursor-pointer group transition-colors">
                        <div className={cn("w-3 h-3 rounded border flex items-center justify-center transition-colors", isSelected ? "bg-blue-600 border-blue-600" : "border-main group-hover:border-blue-500")}>
                            {isSelected && <Check className="w-2.5 h-2.5 text-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className={cn("text-[11px] font-semibold truncate", isSelected ? "text-blue-500" : "text-main")}>{m.firstName} {m.lastName}</p>
                        </div>
                        <input 
                          type="checkbox"
                          className="hidden"
                          checked={isSelected}
                          onChange={() => {
                            let newAssignees = [...(item.assignedUsers || [])];
                            if (isSelected) {
                              newAssignees = newAssignees.filter((id: string) => id !== String(m._id));
                            } else {
                              newAssignees.push(String(m._id));
                            }
                            handleAssignChecklistItem(item._id, newAssignees);
                          }}
                        />
                      </label>
                    );
                })}
                {members.length === 0 && <p className="text-[10px] text-muted text-center py-2">No members found</p>}
              </div>
            )}
          </div>
          <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteChecklistItem(item._id); }} className="p-1.5 text-muted hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all active:scale-90">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export const ChecklistSection: React.FC<ChecklistSectionProps> = ({
  ticket, progress,
  editingChecklistItem, setEditingChecklistItem,
  editChecklistValue, setEditChecklistValue,
  isAddingItem, setIsAddingItem,
  newChecklistItem, setNewChecklistItem,
  handleToggleChecklist,
  handleRenameChecklistItem,
  handleDeleteChecklistItem,
  handleAddChecklistItem,
  handleAssignChecklistItem,
  appendChecklistSubpoint,
  members,
  onReorderChecklist,
  canModify = true
}) => {
  const [assignDropdownId, setAssignDropdownId] = useState<string | null>(null);
  const { user } = useAuthStore();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Insert formatting at cursor position or wrap selected text
  const insertFormatting = (format: 'bold' | 'highlight' | 'h1' | 'h2', setValue: (v: string) => void, value: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.substring(start, end);
    
    let newText = '';
    let cursorOffset = 0;
    
    switch (format) {
      case 'bold':
        if (selectedText) {
          newText = value.substring(0, start) + `**${selectedText}**` + value.substring(end);
          cursorOffset = end + 4;
        } else {
          newText = value.substring(0, start) + '**text**' + value.substring(end);
          cursorOffset = start + 2;
        }
        break;
      case 'highlight':
        if (selectedText) {
          newText = value.substring(0, start) + `==${selectedText}==` + value.substring(end);
          cursorOffset = end + 4;
        } else {
          newText = value.substring(0, start) + '==text==' + value.substring(end);
          cursorOffset = start + 2;
        }
        break;
      case 'h1':
        // Add # at start of current line
        const lineStartH1 = value.lastIndexOf('\n', start - 1) + 1;
        const currentLineH1 = value.substring(lineStartH1);
        if (currentLineH1.startsWith('# ')) {
          newText = value.substring(0, lineStartH1) + currentLineH1.replace(/^# /, '');
        } else if (currentLineH1.startsWith('## ')) {
          newText = value.substring(0, lineStartH1) + currentLineH1.replace(/^## /, '# ');
        } else {
          newText = value.substring(0, lineStartH1) + '# ' + value.substring(lineStartH1);
        }
        cursorOffset = start + 2;
        break;
      case 'h2':
        const lineStartH2 = value.lastIndexOf('\n', start - 1) + 1;
        const currentLineH2 = value.substring(lineStartH2);
        if (currentLineH2.startsWith('## ')) {
          newText = value.substring(0, lineStartH2) + currentLineH2.replace(/^## /, '');
        } else if (currentLineH2.startsWith('# ')) {
          newText = value.substring(0, lineStartH2) + currentLineH2.replace(/^# /, '## ');
        } else {
          newText = value.substring(0, lineStartH2) + '## ' + value.substring(lineStartH2);
        }
        cursorOffset = start + 3;
        break;
    }
    
    setValue(newText);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(cursorOffset, cursorOffset);
    }, 0);
  };

  const checklistItems = (ticket?.checklist || []).filter(Boolean);
  const itemIds = checklistItems.map((item: any) => item._id);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = checklistItems.findIndex((item: any) => item._id === active.id);
    const newIndex = checklistItems.findIndex((item: any) => item._id === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    // Create new order
    const newItems = [...checklistItems];
    const [movedItem] = newItems.splice(oldIndex, 1);
    newItems.splice(newIndex, 0, movedItem);

    const orderedIds = newItems.map((item: any) => item._id);
    onReorderChecklist?.(orderedIds);
  };

  return (
    <div className="flex-1 space-y-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-input border border-main flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <h4 className="text-[10px] font-black uppercase tracking-widest text-muted/50">Objectives</h4>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-black text-muted uppercase">{progress}% Complete</span>
          <div className="w-24 h-1.5 bg-input border border-main rounded-full overflow-hidden">
            <div className="h-full bg-blue-600 transition-all duration-500 shadow-[0_0_8px_rgba(37,99,235,0.4)]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {checklistItems.map((item: any, index: number) => {
              const isAssignedToMe = item.assignedUsers?.includes(user?._id);
              const assignedMembers = members.filter(m => m && item.assignedUsers?.includes(String(m._id)));
              
              return (
                <SortableChecklistItem
                  key={item._id}
                  item={item}
                  index={index}
                  isAssignedToMe={isAssignedToMe}
                  assignedMembers={assignedMembers}
                  editingChecklistItem={editingChecklistItem}
                  setEditingChecklistItem={setEditingChecklistItem}
                  editChecklistValue={editChecklistValue}
                  setEditChecklistValue={setEditChecklistValue}
                  handleToggleChecklist={handleToggleChecklist}
                  handleRenameChecklistItem={handleRenameChecklistItem}
                  handleDeleteChecklistItem={handleDeleteChecklistItem}
                  handleAssignChecklistItem={handleAssignChecklistItem}
                  assignDropdownId={assignDropdownId}
                  setAssignDropdownId={setAssignDropdownId}
                  members={members}
                  insertFormatting={insertFormatting}
                  textareaRef={textareaRef}
                  appendChecklistSubpoint={appendChecklistSubpoint}
                  canModify={canModify}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      {canModify && (
        <div>
          {isAddingItem ? (
            <div className="p-4 bg-input/40 border border-blue-500/30 rounded-2xl animate-in slide-in-from-bottom-2 duration-300">
              <form onSubmit={handleAddChecklistItem} className="flex gap-3">
                <textarea
                  className="flex-1 bg-transparent border-none outline-none text-sm font-bold text-main placeholder:text-muted/40 resize-none leading-relaxed py-1 custom-scrollbar"
                  autoFocus
                  rows={1}
                  placeholder="Add objective... (Shift+Enter for sub-points)"
                  value={newChecklistItem}
                  onChange={e => {
                    setNewChecklistItem(e.target.value);
                    // Auto-resize
                    e.target.style.height = 'auto';
                    e.target.style.height = e.target.scrollHeight + 'px';
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleAddChecklistItem(e);
                    } else if (e.key === 'Enter' && e.shiftKey) {
                      e.preventDefault();
                      setNewChecklistItem(appendChecklistSubpoint(newChecklistItem));
                    }
                  }}
                />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setIsAddingItem(false)} className="px-3 py-1.5 text-[10px] font-black uppercase text-muted hover:text-main">Cancel</button>
                  <button type="submit" className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-[10px] font-black uppercase shadow-lg shadow-blue-500/20">Add Task</button>
                </div>
              </form>
            </div>
          ) : (
            <button onClick={() => setIsAddingItem(true)} className="w-full p-4 border border-dashed border-main rounded-2xl text-[11px] font-black uppercase tracking-widest text-muted hover:text-blue-600 hover:border-blue-600/50 hover:bg-blue-500/5 transition-all text-left flex items-center gap-3">
              <Plus className="w-4 h-4" /> Add Objective
            </button>
          )}
        </div>
      )}
    </div>
  );
};
