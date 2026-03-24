import { TicketColumn } from '../models/TicketColumn';
import { Ticket } from '../models/Ticket';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { ActivityLog } from '../models/ActivityLog';

export const createColumnService = async (data: any, orgId: string) => {
  const columnCount = await TicketColumn.countDocuments({ projectId: data.projectId });
  const column = await TicketColumn.create({ ...data, order: columnCount, organizationId: orgId });
  return column;
};

export const updateColumnService = async (columnId: string, name: string, userId: string) => {
  const column = await TicketColumn.findById(columnId);
  if (!column) throw new CustomError('Column not found', HTTP_STATUS.NOT_FOUND);

  const oldName = column.name;
  column.name = name;
  await column.save();

  ActivityLog.create({
    organizationId: (column as any).organizationId,
    projectId: column.projectId,
    userId,
    action: 'UPDATE_COLUMN',
    entityType: 'PROJECT',
    metadata: { oldName, newName: name }
  }).catch(console.error);

  return column;
};

export const deleteColumnService = async (columnId: string, userId: string) => {
  const ticketsExist = await Ticket.exists({ columnId });
  if (ticketsExist) {
    throw new CustomError('Cannot delete column that contains tickets. Please move or delete the tickets first.', HTTP_STATUS.BAD_REQUEST);
  }

  const column = await TicketColumn.findById(columnId);
  if (!column) throw new CustomError('Column not found', HTTP_STATUS.NOT_FOUND);

  await TicketColumn.findByIdAndDelete(columnId);

  ActivityLog.create({
    organizationId: (column as any).organizationId,
    projectId: column.projectId,
    userId,
    action: 'DELETE_COLUMN',
    entityType: 'PROJECT',
    metadata: { columnName: column.name }
  }).catch(console.error);

  return column;
};
