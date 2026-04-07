import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Ticket, TicketColumn } from '../../types';
import api from '../../services/api';
import { reorderTicketsInColumn } from '../../services/ticket.service';
import { useProjectStore } from '../../store/projectStore';
import { useTicketStore } from '../../store/ticketStore';
import { TicketCard } from '../ticket/TicketCard';
import { ColumnContainer } from './ColumnContainer';
import { isPast, isToday } from 'date-fns';

interface KanbanBoardProps {
  columns: TicketColumn[];
  tickets: Ticket[];
  onTicketClick?: (id: string, tab?: 'DETAILS' | 'TELEMETRY' | 'COMMENTS') => void;
  onQuickAdd?: (column: TicketColumn) => void;
  isFullScreen?: boolean;
}

const NON_PAN_SELECTOR = 'button, input, textarea, select, [data-no-pan="true"], [role="dialog"]';
const COLUMN_WIDTH = 258;
const COLUMN_HEIGHT = 480;
const COLUMN_GAP = 14;
const DEFAULT_TOP = 12;

export const KanbanBoard = ({ columns, tickets, onTicketClick, onQuickAdd, isFullScreen = false }: KanbanBoardProps) => {
  const { updateTicketLocal } = useTicketStore();
  const { updateColumnLocal } = useProjectStore();
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);
  const [workspaceOffset, setWorkspaceOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [movingColumnId, setMovingColumnId] = useState<string | null>(null);
  const dragStartColRef = useRef<string | null>(null);
  const panStateRef = useRef<{ pointerId: number | null; startX: number; startY: number; originX: number; originY: number }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });
  const columnDragRef = useRef<{ columnId: string; pointerId: number; offsetX: number; offsetY: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const ticketMap = useMemo(() => new Map(tickets.map((ticket) => [ticket._id, ticket])), [tickets]);

  // Virtual Due Column Calculation
  const { dueColumn, dueTickets } = useMemo(() => {
    const overdue = tickets.filter(t => {
      const dueDate = t.dueDate ? new Date(t.dueDate) : null;
      return dueDate && isPast(dueDate) && !isToday(dueDate) && t.status !== 'DONE';
    });

    if (overdue.length === 0) return { dueColumn: null, dueTickets: [] };

    return {
      dueColumn: {
        _id: 'virtual-due-column',
        name: 'DUE',
        posX: -280, // Positioned to the left of the main board
        posY: DEFAULT_TOP,
        boardId: columns[0]?.boardId || 'virtual',
        isVirtual: true,
      } as any,
      dueTickets: overdue
    };
  }, [tickets, columns]);

  const normalizedColumns = useMemo(
    () => {
      const base = columns.map((column, index) => ({
        ...column,
        posX: typeof column.posX === 'number' ? column.posX : index * (COLUMN_WIDTH + COLUMN_GAP),
        posY: typeof column.posY === 'number' ? column.posY : DEFAULT_TOP,
      }));

      if (dueColumn) {
        return [dueColumn, ...base];
      }
      return base;
    },
    [columns, dueColumn]
  );

  const canvasSize = useMemo(() => {
    const minX = normalizedColumns.reduce((value, column) => Math.min(value, column.posX || 0), 0);
    const maxX = normalizedColumns.reduce((value, column) => Math.max(value, (column.posX || 0) + (column.width || COLUMN_WIDTH)), 0);
    const maxY = normalizedColumns.reduce((value, column) => Math.max(value, (column.posY || DEFAULT_TOP) + (column.height || COLUMN_HEIGHT)), 0);

    // Adjust workspace width to accommodate potential negative start for DUE column
    const offset = Math.abs(minX);
    return {
      width: Math.max(maxX + offset + 120, normalizedColumns.length * (COLUMN_WIDTH + COLUMN_GAP) + 140, 1200),
      height: Math.max(maxY + 120, 620),
    };
  }, [normalizedColumns]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (!columnDragRef.current || !canvasRef.current) return;
      if (columnDragRef.current.columnId === 'virtual-due-column') return; // Don't move virtual column

      const rect = canvasRef.current.getBoundingClientRect();
      const nextX = Math.max(0, event.clientX - rect.left - columnDragRef.current.offsetX - workspaceOffset.x);
      const nextY = Math.max(8, event.clientY - rect.top - columnDragRef.current.offsetY - workspaceOffset.y);
      updateColumnLocal(columnDragRef.current.columnId, { posX: nextX, posY: nextY });
    };

    const handlePointerUp = async () => {
      if (!columnDragRef.current) return;

      const columnId = columnDragRef.current.columnId;
      const latestColumn = normalizedColumns.find((column) => column._id === columnId);
      columnDragRef.current = null;
      setMovingColumnId(null);

      if (!latestColumn || columnId === 'virtual-due-column') return;
      try {
        await api.put(`/columns/${columnId}`, {
          posX: latestColumn.posX,
          posY: latestColumn.posY,
        });
      } catch { }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [normalizedColumns, updateColumnLocal, workspaceOffset.x, workspaceOffset.y]);

  const handleColumnMoveStart = (event: ReactPointerEvent<HTMLDivElement>, column: TicketColumn) => {
    if (!canvasRef.current || column._id === 'virtual-due-column') return;
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = canvasRef.current.getBoundingClientRect();
    const currentX = typeof column.posX === 'number' ? column.posX : 0;
    const currentY = typeof column.posY === 'number' ? column.posY : DEFAULT_TOP;

    columnDragRef.current = {
      columnId: column._id,
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left - workspaceOffset.x - currentX,
      offsetY: event.clientY - rect.top - workspaceOffset.y - currentY,
    };
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch { }
    setMovingColumnId(column._id);
  };

  const handleWorkspacePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest(NON_PAN_SELECTOR)) return;

    panStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: workspaceOffset.x,
      originY: workspaceOffset.y,
    };
    setIsPanning(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleWorkspacePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPanning || panStateRef.current.pointerId !== event.pointerId) return;
    const nextX = panStateRef.current.originX + (event.clientX - panStateRef.current.startX);
    const nextY = panStateRef.current.originY + (event.clientY - panStateRef.current.startY);
    setWorkspaceOffset({ x: nextX, y: nextY });
  };

  const handleWorkspacePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (panStateRef.current.pointerId !== event.pointerId) return;
    setIsPanning(false);
    panStateRef.current.pointerId = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    if (active.data.current?.type === 'Ticket') {
      const ticket = active.data.current.ticket as Ticket;
      setActiveTicket(ticket);
      dragStartColRef.current = ticket.columnId || null;
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || active.data.current?.type !== 'Ticket') return;

    const activeId = active.id as string;
    const overId = over.id as string;
    const activeTicketData = ticketMap.get(activeId);
    if (!activeTicketData) return;

    const activeColumnId = activeTicketData.columnId as string;
    let overColumnId = '';

    const isOverColumn = normalizedColumns.some((column) => column._id === overId);
    if (isOverColumn) {
      if (overId === 'virtual-due-column') return; // Deny dropping into DUE virtual column
      overColumnId = overId;
    } else {
      const overTicket = ticketMap.get(overId);
      if (overTicket) {
        if (overTicket.columnId === 'virtual-due-column') return; // Deny
        overColumnId = overTicket.columnId as string;
      }
    }

    if (!overColumnId || activeColumnId === overColumnId) return;
    const overColumn = normalizedColumns.find((column) => column._id === overColumnId);
    updateTicketLocal(activeId, {
      columnId: overColumnId,
      ...(overColumn ? { status: overColumn.name, boardId: overColumn.boardId } : {}),
    });
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTicket(null);

    if (active.data.current?.type !== 'Ticket') {
      dragStartColRef.current = null;
      return;
    }

    const ticketId = active.id as string;
    const ticket = ticketMap.get(ticketId);
    if (!ticket) {
      dragStartColRef.current = null;
      return;
    }

    const originalColumnId = dragStartColRef.current;
    const originalColumn = normalizedColumns.find((column) => column._id === originalColumnId);
    const finalColumnId = ticket.columnId as string;

    if (originalColumnId && finalColumnId !== originalColumnId && finalColumnId !== 'virtual-due-column') {
      // Cross-column move
      try {
        await api.patch(`/tickets/${ticketId}/move`, { columnId: finalColumnId });
      } catch {
        updateTicketLocal(ticketId, {
          columnId: originalColumnId,
          ...(originalColumn ? { status: originalColumn.name, boardId: originalColumn.boardId } : {}),
        });
      }
    } else if (originalColumnId && finalColumnId === originalColumnId && over && active.id !== over.id) {
      // Same-column reorder
      const columnTickets = tickets
        .filter(t => t.columnId === finalColumnId)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      
      const oldIndex = columnTickets.findIndex(t => t._id === active.id);
      const newIndex = columnTickets.findIndex(t => t._id === over.id);
      
      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        const reorderedTickets = arrayMove(columnTickets, oldIndex, newIndex);
        const orderedIds = reorderedTickets.map(t => t._id);
        
        // Optimistic update: set order on each ticket
        reorderedTickets.forEach((t, idx) => {
          updateTicketLocal(t._id, { order: idx });
        });
        
        // Persist to backend
        try {
          await reorderTicketsInColumn(finalColumnId, orderedIds);
        } catch (err) {
          console.error('Reorder tickets failed', err);
        }
      }
    }

    dragStartColRef.current = null;
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div
        className={`relative flex-1 overflow-auto custom-scrollbar ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handleWorkspacePointerDown}
        onPointerMove={handleWorkspacePointerMove}
        onPointerUp={handleWorkspacePointerUp}
        onPointerCancel={handleWorkspacePointerUp}
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.12) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div
          ref={canvasRef}
          className="relative will-change-transform"
          style={{
            width: `${canvasSize.width}px`,
            height: `${canvasSize.height}px`,
            transform: `translate(${workspaceOffset.x}px, ${workspaceOffset.y}px)`,
          }}
        >
          {normalizedColumns.map((column) => (
            <ColumnContainer
              key={column._id}
              column={column}
              tickets={column._id === 'virtual-due-column' ? dueTickets : tickets.filter((ticket) => ticket.columnId === column._id).sort((a, b) => (a.order || 0) - (b.order || 0))}
              onTicketClick={onTicketClick || (() => { })}
              onQuickAdd={onQuickAdd}
              isMoving={movingColumnId === column._id}
              onMoveStart={handleColumnMoveStart}
              isFullScreen={isFullScreen}
              style={{ left: column.posX, top: column.posY }}
            />
          ))}
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {activeTicket ? (
          <div className="rotate-2 opacity-90 pointer-events-none scale-105 shadow-2xl">
            <TicketCard ticket={activeTicket} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
