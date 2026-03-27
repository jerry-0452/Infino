import { Board } from '../models/Board';
import { Project } from '../models/Project';
import { TicketColumn } from '../models/TicketColumn';
import { Ticket } from '../models/Ticket';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

const DEFAULT_COLUMNS = ['To Do', 'In Progress', 'QA', 'Done'];

export const createBoardService = async (
  projectId: string,
  organizationId: string,
  userId: string,
  payload: { name: string; description?: string; color?: string }
) => {
  const project = await Project.findOne({ _id: projectId, organizationId });
  if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);

  const order = await Board.countDocuments({ projectId, organizationId });
  const board = await Board.create({
    name: payload.name,
    description: payload.description || '',
    color: payload.color || '#6d4aa2',
    projectId,
    organizationId,
    createdBy: userId,
    order,
  });

  await Promise.all(
    DEFAULT_COLUMNS.map((name, index) =>
      TicketColumn.create({
        name,
        order: index,
        posX: index * 272,
        posY: 12,
        projectId,
        boardId: board._id,
        organizationId,
      })
    )
  );

  return board;
};

export const getBoardsByProjectService = async (projectId: string, organizationId: string) => {
  return Board.find({ projectId, organizationId }).sort({ order: 1, createdAt: 1 });
};

export const updateBoardService = async (boardId: string, organizationId: string, payload: Record<string, unknown>) => {
  const updateData: Record<string, unknown> = {};
  if (typeof payload.name === 'string') updateData.name = payload.name.trim();
  if (typeof payload.description === 'string') updateData.description = payload.description.trim();
  if (typeof payload.color === 'string') updateData.color = payload.color;
  if (typeof payload.wallpaperUrl === 'string') updateData.wallpaperUrl = payload.wallpaperUrl;
  if (typeof payload.order === 'number') updateData.order = payload.order;

  const board = await Board.findOneAndUpdate({ _id: boardId, organizationId }, updateData, { returnDocument: 'after' });
  if (!board) throw new CustomError('Board not found', HTTP_STATUS.NOT_FOUND);
  return board;
};

export const deleteBoardService = async (boardId: string, organizationId: string) => {
  const board = await Board.findOne({ _id: boardId, organizationId });
  if (!board) throw new CustomError('Board not found', HTTP_STATUS.NOT_FOUND);

  await Ticket.deleteMany({ boardId, organizationId });
  await TicketColumn.deleteMany({ boardId, organizationId });
  await Board.deleteOne({ _id: boardId, organizationId });

  const remainingBoards = await Board.find({ projectId: board.projectId, organizationId }).sort({ order: 1, createdAt: 1 });
  await Promise.all(
    remainingBoards.map((item, index) =>
      Board.updateOne({ _id: item._id }, { $set: { order: index } })
    )
  );
};

export const duplicateBoardService = async (
  boardId: string,
  organizationId: string,
  userId: string,
  payload?: { targetProjectId?: string; name?: string }
) => {
  const sourceBoard = await Board.findOne({ _id: boardId, organizationId });
  if (!sourceBoard) throw new CustomError('Board not found', HTTP_STATUS.NOT_FOUND);

  const targetProjectId = payload?.targetProjectId || sourceBoard.projectId;
  const project = await Project.findOne({ _id: targetProjectId, organizationId });
  if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);

  const nextOrder = await Board.countDocuments({ projectId: targetProjectId, organizationId });
  const duplicatedBoard = await Board.create({
    name: payload?.name?.trim() || `${sourceBoard.name} Copy`,
    description: sourceBoard.description || '',
    color: sourceBoard.color || '#6d4aa2',
    projectId: targetProjectId,
    organizationId,
    createdBy: userId,
    order: nextOrder,
  });

  const sourceColumns = await TicketColumn.find({ boardId, organizationId }).sort({ order: 1, createdAt: 1 }).lean();
  const columnIdMap = new Map<string, string>();

  await Promise.all(
    sourceColumns.map(async (column, index) => {
      const createdColumn = await TicketColumn.create({
        name: column.name,
        order: index,
        color: column.color || '#005bc4',
        posX: typeof column.posX === 'number' ? column.posX : index * 272,
        posY: typeof column.posY === 'number' ? column.posY : 12,
        projectId: targetProjectId,
        boardId: duplicatedBoard._id,
        organizationId,
      });
      columnIdMap.set(column._id, createdColumn._id);
    })
  );

  const sourceTickets = await Ticket.find({ boardId, organizationId, isDeleted: false }).lean();

  if (sourceTickets.length > 0) {
    await Ticket.insertMany(
      sourceTickets.map((ticket) => {
        const { _id, createdAt, updatedAt, __v, ...rest } = ticket as any;
        return {
          ...rest,
          projectId: targetProjectId,
          boardId: duplicatedBoard._id,
          columnId: columnIdMap.get(ticket.columnId) || ticket.columnId,
          previousColumnId: ticket.previousColumnId ? columnIdMap.get(ticket.previousColumnId) || ticket.previousColumnId : null,
          isDeleted: false,
          deletedAt: null,
          deletedBy: null,
          createdBy: rest.createdBy || userId,
        };
      })
    );
  }

  return duplicatedBoard;
};
