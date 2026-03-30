import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { TicketColumn, Ticket } from '../../types';
import { TicketCard } from '../ticket/TicketCard';
import { MoreHorizontal, Trash2, Edit2, Plus, GripVertical, Copy, ClipboardPaste } from 'lucide-react';
import api from '../../services/api';
import { useProjectStore } from '../../store/projectStore';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
interface Props {
  column: any; // Using any to support virtual column objects
  tickets: Ticket[];
  onTicketClick: (id: string, tab?: 'DETAILS' | 'TELEMETRY' | 'COMMENTS') => void;
  onQuickAdd?: (column: TicketColumn) => void;
  style?: CSSProperties;
  isMoving?: boolean;
  onMoveStart?: (event: ReactPointerEvent<HTMLDivElement>, column: TicketColumn) => void;
  isFullScreen?: boolean;
}

export const ColumnContainer = ({ column, tickets, onTicketClick, onQuickAdd, style, isMoving = false, onMoveStart, isFullScreen = false }: Props) => {
  const MIN_COLUMN_WIDTH = 220;
  const MAX_COLUMN_WIDTH = 720;
  const MIN_COLUMN_HEIGHT = 84;
  const MAX_COLUMN_HEIGHT = 1200;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { isOver, setNodeRef: setDroppableRef } = useDroppable({
    id: column._id,
    data: { type: 'Column', column }
  });

  const { removeColumnLocal, updateColumnLocal, activeProject, activeBoard, copiedColumnIds, addCopiedColumn, clearCopiedColumns, fetchColumns } = useProjectStore();
  
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(column.name || (column as any).title || '');
  const [showMenu, setShowMenu] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showCopyPicker, setShowCopyPicker] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const resizeRef = useRef<{ startX: number; startY: number; startW: number; startH: number; mode: 'width' | 'height' | 'both' } | null>(null);
  const hasCards = tickets.length > 0;
  const isExpanded = hasCards;

  // Content-aware auto-sizing: columns adjust based on tickets they contain
  const TICKET_CARD_HEIGHT = 140; // approximate height of one ticket card + gap (labels + title + desc + footer)
  const BASE_HEADER_HEIGHT = 84;  // header + "add card" button area
  const DEFAULT_COL_WIDTH = 246;
  const EXPANDED_COL_WIDTH = 280; // wider when column has tickets
  const DRAG_BOOST_WIDTH = 300;   // even wider when dragging over

  // Calculate needed height based on ticket count
  const contentHeight = hasCards 
    ? BASE_HEADER_HEIGHT + (tickets.length * TICKET_CARD_HEIGHT) + 20
    : BASE_HEADER_HEIGHT;
  
  // Width: if column has tickets or is being dragged over, expand
  const computedWidth = isOver 
    ? Math.max(column.width || DEFAULT_COL_WIDTH, DRAG_BOOST_WIDTH)
    : hasCards 
      ? Math.max(column.width || DEFAULT_COL_WIDTH, EXPANDED_COL_WIDTH) 
      : (column.width || DEFAULT_COL_WIDTH);

  // Height: match content, or expand during drag  
  const computedHeight = isOver 
    ? Math.max(column.height || contentHeight, contentHeight, 280) // expand for drop zone
    : hasCards 
      ? Math.max(column.height || contentHeight, contentHeight)
      : (column.height || BASE_HEADER_HEIGHT);

  const COLUMN_COLORS = ['#005bc4', '#0f766e', '#7c3aed', '#d97706', '#dc2626', '#4b5563'];
  const allBoards = useProjectStore((state) => state.boards);

  useEffect(() => {
    const handlePointerDownOutside = (event: PointerEvent) => {
      if (!containerRef.current) return;
      if (containerRef.current.contains(event.target as Node)) return;
      setShowMenu(false);
      setShowColorPicker(false);
      setShowCopyPicker(false);
    };

    document.addEventListener('pointerdown', handlePointerDownOutside);
    return () => document.removeEventListener('pointerdown', handlePointerDownOutside);
  }, []);

  const persistColumnSize = async () => {
    if (column.isVirtual) return;
    try {
      await api.put(`/columns/${column._id}`, {
        width: containerRef.current?.offsetWidth,
        height: containerRef.current?.offsetHeight,
      });
    } catch (err) {}
  };

  const startResize = (e: ReactPointerEvent, mode: 'width' | 'height' | 'both') => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    resizeRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: containerRef.current?.offsetWidth || 246,
      startH: containerRef.current?.offsetHeight || (isExpanded ? 460 : 84),
      mode,
    };

    const handleResizeMove = (moveEvent: PointerEvent) => {
      if (!resizeRef.current) return;
      const deltaX = moveEvent.clientX - resizeRef.current.startX;
      const deltaY = moveEvent.clientY - resizeRef.current.startY;
      const nextWidth =
        resizeRef.current.mode === 'height'
          ? resizeRef.current.startW
          : Math.max(MIN_COLUMN_WIDTH, Math.min(MAX_COLUMN_WIDTH, resizeRef.current.startW + deltaX));
      const nextHeight =
        resizeRef.current.mode === 'width'
          ? resizeRef.current.startH
          : Math.max(MIN_COLUMN_HEIGHT, Math.min(MAX_COLUMN_HEIGHT, resizeRef.current.startH + deltaY));
      updateColumnLocal(column._id, { width: nextWidth, height: nextHeight });
    };

    const handleResizeUp = async () => {
      setIsResizing(false);
      window.removeEventListener('pointermove', handleResizeMove);
      window.removeEventListener('pointerup', handleResizeUp);

      await persistColumnSize();
    };

    window.addEventListener('pointermove', handleResizeMove);
    window.addEventListener('pointerup', handleResizeUp);
  };

  const handleResizeStart = (e: ReactPointerEvent) => startResize(e, 'both');
  const handleWidthResizeStart = (e: ReactPointerEvent) => startResize(e, 'width');
  const handleHeightResizeStart = (e: ReactPointerEvent) => startResize(e, 'height');

  const handleRename = async () => {
    if (!editedName.trim() || editedName === column.name) {
      setIsEditing(false);
      return;
    }
    try {
      const name = editedName.trim().toUpperCase();
      const res = await api.put(`/columns/${column._id}`, { name }) as any;
      if (res.data?.success || res.success) {
        updateColumnLocal(column._id, { name });
        setShowMenu(false);
      }
    } catch (err) {}
    setIsEditing(false);
  };

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await api.delete(`/columns/${column._id}`) as any;
      if (res.data?.success || res.success) {
        removeColumnLocal(column._id);
        setShowDeleteConfirm(false);
      }
    } catch (err) {}
    setIsDeleting(false);
  };

  const handleDeleteClick = () => {
    setShowDeleteConfirm(true);
  };

  return (
    <>
    <div 
      ref={(node) => {
        setDroppableRef(node);
        containerRef.current = node;
      }}
      style={{
        ...style,
        width: `${computedWidth}px`,
        height: `${computedHeight}px`,
        minWidth: `${computedWidth}px`,
        maxWidth: `${computedWidth}px`,
        transition: isResizing || isMoving ? 'none' : 'width 0.3s cubic-bezier(0.4,0,0.2,1), height 0.3s cubic-bezier(0.4,0,0.2,1), min-width 0.3s cubic-bezier(0.4,0,0.2,1), max-width 0.3s cubic-bezier(0.4,0,0.2,1), box-shadow 0.3s ease, opacity 0.2s ease',
      }}
      data-no-pan="true"
      className={`absolute touch-none bg-[#1f1f28]/94 backdrop-blur rounded-[18px] flex flex-col border shadow-[0_10px_24px_rgba(15,23,42,0.16)] ${showMenu || showColorPicker || showCopyPicker ? 'overflow-visible z-[120]' : 'overflow-hidden'} ${isFullScreen ? 'z-[60]' : ''} ${isMoving ? 'opacity-90 ring-2 ring-blue-500 z-[140] shadow-[0_20px_40px_rgba(37,99,235,0.28)]' : isOver ? 'border-blue-500/50 ring-2 ring-blue-500/30 shadow-[0_0_30px_rgba(59,130,246,0.15)] z-[130]' : 'border-white/10 hover:border-white/20'} ${isResizing ? 'ring-2 ring-blue-500/50' : ''}`}
    >
      <div 
        className={`sticky top-0 z-10 rounded-t-[18px] group shrink-0 px-3.5 py-3 ${column.isVirtual ? 'cursor-default' : isMoving ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ backgroundColor: column.color || '#2f2f3a' }}
        onPointerDown={(event) => {
          const target = event.target as HTMLElement;
          if (target.closest('button, input, textarea, select')) return;
          if (column.isVirtual) return;
          onMoveStart?.(event, column);
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div
              data-no-pan="true"
              onPointerDown={(event) => {
                if (column.isVirtual) return;
                event.preventDefault();
                event.stopPropagation();
                onMoveStart?.(event, column);
              }}
              className={`${column.isVirtual ? 'cursor-default' : isMoving ? 'cursor-grabbing' : 'cursor-grab'} p-1 -ml-1 rounded text-white/80 hover:bg-white/10`}
            >
              <GripVertical className="w-3.5 h-3.5" />
            </div>
            {isEditing ? (
              <input 
                autoFocus
                className="flex-1 bg-black/20 border border-white/20 rounded px-2 py-1 text-[12px] font-semibold text-white outline-none w-full"
                value={editedName}
                onChange={e => setEditedName(e.target.value)}
                onBlur={handleRename}
                onKeyDown={e => e.key === 'Enter' && handleRename()}
              />
            ) : (
              <h3 
                onClick={() => setIsEditing(true)}
              className="font-bold text-white text-[14px] truncate cursor-text"
              >
                {column.name || (column as any).title}
              </h3>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="bg-black/20 text-white/80 text-[11px] font-semibold px-1.5 py-0.5 rounded-full">
              {tickets.length}
            </span>
            <button 
              onClick={() => setShowMenu(!showMenu)}
              className="p-1 rounded text-white/80 hover:bg-white/10 transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
        <button
          data-no-pan="true"
          onClick={() => onQuickAdd?.(column)}
          className="mt-2.5 w-full text-left text-[12px] font-semibold text-white/85 hover:text-white"
        >
          <Plus className="w-3.5 h-3.5 inline mr-1" />
          Add a card
        </button>
        {showMenu && (
          <>
            <div
              className="absolute right-3 top-[44px] w-44 border border-white/10 rounded-xl shadow-[0_18px_36px_rgba(0,0,0,0.22)] z-[80] py-1 overflow-hidden backdrop-blur-xl"
              style={{ background: `linear-gradient(rgba(15,23,42,0.82), rgba(15,23,42,0.82)), ${activeBoard?.color || '#161b22'}` }}
            >
              <button 
                onClick={() => { setIsEditing(true); setShowMenu(false); }}
                className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 flex items-center gap-2 transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5" /> Rename
              </button>
                <button
                  onClick={() => setShowColorPicker((value) => !value)}
                  className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 flex items-center gap-2 transition-colors"
                >
                  <div className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: column.color || '#ffffff' }} />
                  Color
                </button>
                <button
                  onClick={() => {
                    addCopiedColumn(column._id, column.name);
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 flex items-center gap-2 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy column
                </button>
                <button
                  onClick={() => setShowCopyPicker((value) => !value)}
                  className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 flex items-center gap-2 transition-colors"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  Copy to board
                </button>
                {copiedColumnIds.length > 0 && activeBoard?._id && !copiedColumnIds.includes(column._id) && (
                  <button
                    onClick={async () => {
                      await Promise.all(
                        copiedColumnIds.map((copiedId) => api.post(`/columns/${copiedId}/copy`, { targetBoardId: activeBoard._id }))
                      );
                      if (activeProject?._id && activeBoard?._id) {
                        await fetchColumns(activeProject._id, activeBoard._id);
                      }
                      clearCopiedColumns();
                      setShowMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 flex items-center gap-2 transition-colors"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    Paste here ({copiedColumnIds.length})
                  </button>
                )}
                <button 
                  onClick={() => { handleDeleteClick(); setShowMenu(false); }}
                  className="w-full text-left px-3 py-2 text-sm text-red-500 hover:bg-red-500/10 flex items-center gap-2 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
              <button
                onClick={async () => {
                  updateColumnLocal(column._id, { width: undefined, height: undefined });
                  await api.put(`/columns/${column._id}`, { width: null, height: null });
                  setShowMenu(false);
                }}
                className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 flex items-center gap-2 transition-colors"
              >
                <GripVertical className="w-3.5 h-3.5" /> Reset size
              </button>
            </div>
            {showColorPicker && (
              <div
                className="absolute right-3 top-[136px] w-40 border border-white/10 rounded-xl shadow-lg z-[80] p-3 backdrop-blur-xl"
                style={{ background: `linear-gradient(rgba(15,23,42,0.82), rgba(15,23,42,0.82)), ${activeBoard?.color || '#161b22'}` }}
              >
                <div className="grid grid-cols-3 gap-2">
                  {COLUMN_COLORS.map((color) => (
                    <button
                      key={color}
                      onClick={async () => {
                        const res: any = await api.put(`/columns/${column._id}`, { color });
                        if (res.success) {
                          updateColumnLocal(column._id, { color });
                        }
                        setShowColorPicker(false);
                        setShowMenu(false);
                      }}
                      className="w-8 h-8 rounded-md border border-main"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            )}
            {showCopyPicker && (
              <div
                className="absolute right-3 top-[136px] w-48 border border-white/10 rounded-xl shadow-[0_18px_36px_rgba(0,0,0,0.22)] z-[80] p-3 space-y-2 backdrop-blur-xl"
                style={{ background: `linear-gradient(rgba(15,23,42,0.82), rgba(15,23,42,0.82)), ${activeBoard?.color || '#161b22'}` }}
              >
                <p className="text-xs font-semibold text-white/70">Copy this column with tickets</p>
                {allBoards
                  .filter((board) => board._id !== activeBoard?._id && board.projectId === activeProject?._id)
                  .map((board) => (
                    <button
                      key={board._id}
                      onClick={async () => {
                        const res: any = await api.post(`/columns/${column._id}/copy`, { targetBoardId: board._id });
                        if (res.success) {
                          setShowCopyPicker(false);
                          setShowMenu(false);
                        }
                      }}
                      className="w-full text-left px-3 py-2 rounded-md text-sm text-white hover:bg-white/10"
                    >
                      {board.name}
                    </button>
                  ))}
              </div>
            )}
          </>
        )}
      </div>

      {(isExpanded || isOver) ? (
        <div className={`overflow-y-auto overscroll-contain scroll-smooth px-2 py-2 flex flex-col gap-2 custom-scrollbar transition-all duration-300 min-h-[50px] flex-1 ${isOver ? 'bg-blue-500/5' : ''}`}>
          <SortableContext items={tickets.filter(Boolean).map(t => t._id)} strategy={verticalListSortingStrategy}>
            {tickets.filter(Boolean).map(ticket => (
              <TicketCard 
                key={ticket._id} 
                ticket={ticket} 
                onClick={(tab) => onTicketClick(ticket._id, tab)} 
              />
            ))}
          </SortableContext>
          
          {isOver && !hasCards && (
            <div className="rounded-xl border-2 border-dashed border-blue-500 bg-blue-500/10 flex flex-col items-center justify-center px-3 py-10 animate-pulse">
               <div className="text-[12px] font-black uppercase text-blue-600 tracking-widest">Drop here</div>
            </div>
          )}
          
          {!isOver && !hasCards && (
            <div className="rounded-xl border border-dashed border-white/10 flex-1 flex flex-col items-center justify-center px-3 py-6 opacity-40">
               <div className="text-[11px] font-medium text-muted uppercase tracking-tighter">Empty Sector</div>
            </div>
          )}
        </div>
      ) : null}

      <div 
        onPointerDown={handleWidthResizeStart}
        className="absolute top-14 right-0 h-[calc(100%-24px)] w-4 cursor-ew-resize z-20 group/resize-x"
        title="Drag to resize width"
      >
        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-20 rounded-full bg-white/10 group-hover/resize-x:bg-blue-500/70 transition-colors" />
      </div>

      <div
        onPointerDown={handleHeightResizeStart}
        className="absolute bottom-0 left-3 right-3 h-4 cursor-ns-resize z-20 group/resize-y"
        title="Drag to resize height"
      >
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 h-1.5 w-20 rounded-full bg-white/10 group-hover/resize-y:bg-blue-500/70 transition-colors" />
      </div>

      <div 
        onPointerDown={handleResizeStart}
        className="absolute bottom-0 right-0 w-5 h-5 cursor-se-resize flex items-center justify-center group/resize z-20"
        title="Drag to resize width and height"
      >
        <div className="w-2 h-2 rounded-full bg-white/20 group-hover/resize:bg-blue-500 transition-colors" />
      </div>

    </div>
    <ConfirmationModal
      isOpen={showDeleteConfirm}
      onClose={() => setShowDeleteConfirm(false)}
      onConfirm={confirmDelete}
      loading={isDeleting}
      title="Purge Column?"
      message={`Eliminate "${column.name}" and all its contents? Associated tickets will lose their status mapping.`}
      confirmText="Purge Now"
      cancelText="Defuse"
      type="danger"
    />
    </>
  );
};
