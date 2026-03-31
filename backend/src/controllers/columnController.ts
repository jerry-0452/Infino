import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { TicketColumn } from '../models/TicketColumn';
import { Ticket } from '../models/Ticket';
import { Board } from '../models/Board';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { v4 as uuidv4 } from 'uuid';

export const getProjectColumns = async (req: AuthRequest, res: Response) => {
  const projectId = req.params.projectId as string;
  const boardId = req.query.boardId as string;
  const orgId = req.activeOrgId;

  if (!orgId) throw new CustomError('Organization context required', HTTP_STATUS.FORBIDDEN);

  const columns = await TicketColumn.find({ 
    projectId: String(projectId), 
    ...(boardId ? { boardId: String(boardId) } : {}),
    organizationId: String(orgId) 
  }).sort({ order: 1 });

  res.json({ success: true, data: columns });
};

export const createColumn = async (req: AuthRequest, res: Response) => {
  const projectId = String(req.params.projectId);
  const { name, order, color, boardId, posX, posY, width, height } = req.body;
  const orgId = req.activeOrgId;

  if (!orgId) throw new CustomError('Organization context required', HTTP_STATUS.FORBIDDEN);
  if (!name) throw new CustomError('Column name is required', HTTP_STATUS.BAD_REQUEST);

  // Check for duplicate column name in the same board
  const normalizedName = String(name).toUpperCase().trim();
  const existingColumn = await TicketColumn.findOne({
    boardId: String(boardId),
    organizationId: String(orgId),
    name: normalizedName
  });
  
  if (existingColumn) {
    throw new CustomError(`A column with the name "${normalizedName}" already exists in this board`, HTTP_STATUS.BAD_REQUEST);
  }

  const column = await TicketColumn.create({
    name: String(name).toUpperCase().trim(),
    order: typeof order === 'number' ? order : 0,
    color: color || '#005bc4',
    posX: typeof posX === 'number' ? posX : 0,
    posY: typeof posY === 'number' ? posY : 0,
    width: typeof width === 'number' ? width : undefined,
    height: typeof height === 'number' ? height : undefined,
    projectId: String(projectId),
    boardId: String(boardId),
    organizationId: String(orgId),
  });

  res.status(HTTP_STATUS.CREATED).json({ success: true, data: column });
};

export const updateColumn = async (req: AuthRequest, res: Response) => {
  const columnId = String(req.params.id);
  const orgId = req.activeOrgId;

  if (!orgId) throw new CustomError('Organization context required', HTTP_STATUS.FORBIDDEN);

  // Only allow updating safe mutable presentation fields
  const updateData: Record<string, any> = {};
  
  // If updating name, check for duplicates in the same board
  if (req.body.name) {
    const normalizedName = String(req.body.name).toUpperCase().trim();
    const currentColumn = await TicketColumn.findById(columnId);
    if (currentColumn) {
      const existingColumn = await TicketColumn.findOne({
        boardId: currentColumn.boardId,
        organizationId: String(orgId),
        name: normalizedName,
        _id: { $ne: columnId }
      });
      if (existingColumn) {
        throw new CustomError(`A column with the name "${normalizedName}" already exists in this board`, HTTP_STATUS.BAD_REQUEST);
      }
    }
    updateData.name = normalizedName;
  }
  if (typeof req.body.order === 'number') updateData.order = req.body.order;
  if (req.body.color) updateData.color = req.body.color;
  if (typeof req.body.posX === 'number') updateData.posX = req.body.posX;
  if (typeof req.body.posY === 'number') updateData.posY = req.body.posY;
  if (typeof req.body.width === 'number') updateData.width = req.body.width;
  if (typeof req.body.height === 'number') updateData.height = req.body.height;
  if (req.body.width === null) updateData.width = null;
  if (req.body.height === null) updateData.height = null;

  const column = await TicketColumn.findOneAndUpdate(
    { _id: columnId, organizationId: String(orgId) },
    updateData,
    { returnDocument: 'after' }
  );

  if (!column) throw new CustomError('Column not found', HTTP_STATUS.NOT_FOUND);

  res.json({ success: true, data: column });
};

export const deleteColumn = async (req: AuthRequest, res: Response) => {
  const columnId = String(req.params.id);
  const orgId = req.activeOrgId;

  if (!orgId) throw new CustomError('Organization context required', HTTP_STATUS.FORBIDDEN);

  const column = await TicketColumn.findOne({ _id: columnId, organizationId: String(orgId) });
  if (!column) throw new CustomError('Column not found', HTTP_STATUS.NOT_FOUND);

  // Handle tickets safely: Move them to another column before deleting this one
  const fallbackColumn = await TicketColumn.findOne({ 
    projectId: column.projectId, 
    organizationId: orgId,
    _id: { $ne: columnId }
  }).sort({ order: 1 });

  if (fallbackColumn) {
    await Ticket.updateMany(
      { columnId: columnId, organizationId: orgId },
      { columnId: fallbackColumn._id }
    );
  } else {
    // If no other column exists, we can't delete the last column
    throw new CustomError('Cannot delete the only column in this project', HTTP_STATUS.BAD_REQUEST);
  }

  await TicketColumn.findByIdAndDelete(columnId);

  res.json({ success: true, message: `Column deleted. Tickets moved to ${fallbackColumn.name}` });
};

export const reorderColumns = async (req: AuthRequest, res: Response) => {
  const { columns, boardId } = req.body; 
  const orgId = req.activeOrgId;

  if (!orgId) throw new CustomError('Organization context required', HTTP_STATUS.FORBIDDEN);
  if (!Array.isArray(columns)) throw new CustomError('Columns array is required', HTTP_STATUS.BAD_REQUEST);

  await Promise.all(
    columns.map((col: any) => 
      TicketColumn.updateOne(
        { _id: String(col.id || col._id), organizationId: String(orgId), ...(boardId ? { boardId: String(boardId) } : {}) },
        { order: col.order }
      )
    )
  );

  res.json({ success: true, message: 'Columns reordered' });
};

export const copyColumnToBoard = async (req: AuthRequest, res: Response) => {
  const columnId = String(req.params.id);
  const { targetBoardId } = req.body;
  const orgId = req.activeOrgId;

  if (!orgId) throw new CustomError('Organization context required', HTTP_STATUS.FORBIDDEN);
  if (!targetBoardId) throw new CustomError('Target board is required', HTTP_STATUS.BAD_REQUEST);

  const sourceColumn = await TicketColumn.findOne({ _id: columnId, organizationId: String(orgId) });
  if (!sourceColumn) throw new CustomError('Column not found', HTTP_STATUS.NOT_FOUND);

  const targetBoard = await Board.findOne({ _id: String(targetBoardId), organizationId: String(orgId) });
  if (!targetBoard) throw new CustomError('Target board not found', HTTP_STATUS.NOT_FOUND);

  const nextOrder = await TicketColumn.countDocuments({ boardId: String(targetBoardId), organizationId: String(orgId) });
  const copiedColumn = await TicketColumn.create({
    name: sourceColumn.name,
    order: nextOrder,
    color: sourceColumn.color,
    posX: typeof sourceColumn.posX === 'number' ? sourceColumn.posX + 28 : nextOrder * 280,
    posY: typeof sourceColumn.posY === 'number' ? sourceColumn.posY + 28 : 0,
    width: sourceColumn.width,
    height: sourceColumn.height,
    projectId: targetBoard.projectId,
    boardId: targetBoard._id,
    organizationId: String(orgId),
  });

  const sourceTickets = await Ticket.find({ columnId: columnId, organizationId: String(orgId), isDeleted: false });
  if (sourceTickets.length > 0) {
    await Ticket.insertMany(
      sourceTickets.map((ticket) => {
        const ticketDoc = ticket.toObject() as Record<string, any>;
        return {
          ...ticketDoc,
        _id: uuidv4(),
        columnId: copiedColumn._id,
        projectId: targetBoard.projectId,
        boardId: targetBoard._id,
        previousColumnId: null,
        deletedAt: null,
        deletedBy: null,
        isDeleted: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        };
      })
    );
  }

  res.json({ success: true, data: copiedColumn, message: 'Column copied successfully' });
};
