import cron from 'node-cron';
import { Ticket } from '../models/Ticket';
import { Notification } from '../models/Notification';
import { io } from '../socket';

export const startDueDateJob = () => {
    // Run every day at 9:00 AM
    cron.schedule('0 9 * * *', async () => {
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);

        const twoDaysAgo = new Date(today);
        twoDaysAgo.setDate(today.getDate() - 2);

        const dueTickets = await Ticket.find({
            dueDate: { $lte: tomorrow },
            createdAt: { $lte: twoDaysAgo },
            status: { $ne: 'DONE' },
            isDeleted: false
        }).populate('assignedUsers');

        for (const ticket of dueTickets) {
            const dueDate = new Date(ticket.dueDate!);
            const isOverdue = dueDate < today;
            const message = isOverdue 
                ? `CRITICAL: Ticket "${ticket.title}" is OVERDUE!` 
                : `MISSION ALERT: Ticket "${ticket.title}" is due SOON.`;

            const type = isOverdue ? 'OVERDUE' : 'REMINDER';

            for (const user of ticket.assignedUsers as any) {
                const notif = await Notification.create({
                    recipientId: user._id,
                    organizationId: ticket.organizationId,
                    type,
                    message,
                    ticketId: ticket._id,
                    title: isOverdue ? 'Overdue Alert' : 'Deadline Approaching',
                    isRead: false
                });

                if (io) {
                    io.to(ticket.organizationId.toString()).emit('notification', notif);
                }
            }
        }
    });
};
