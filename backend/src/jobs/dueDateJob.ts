import cron from 'node-cron';
import { Ticket } from '../models/Ticket';
import { Notification } from '../models/Notification';
import { io } from '../socket';

export const startDueDateJob = () => {
    // Run every hour to ensure real-time accuracy for due-soon and overdue checks
    cron.schedule('0 * * * *', async () => {
        const now = new Date();
        const twentyFourHoursFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

        // 1. Find tickets due within the next 24 hours
        // We use $lte for twentyFourHoursFromNow and we might want to ensure we don't send duplicates
        const dueSoonTickets = await Ticket.find({
            dueDate: { $gt: now, $lte: twentyFourHoursFromNow },
            status: { $ne: 'DONE' },
            isDeleted: false,
            $or: [{ lastReminderSent: { $exists: false } }, { lastReminderSent: { $lt: now } }] // Simple throttle
        }).populate('assignedUsers');

        for (const ticket of dueSoonTickets) {
            for (const user of ticket.assignedUsers as any) {
                const notif = await Notification.create({
                    recipientId: user._id,
                    organizationId: ticket.organizationId,
                    type: 'DUE_SOON',
                    message: `MISSION ALERT: Ticket "${ticket.title}" is due within 24 hours!`,
                    ticketId: ticket._id,
                    title: 'Deadline Approaching',
                    isRead: false
                });
                if (io) io.to(user._id.toString()).emit('notification', notif);
            }
            // Track that we sent a reminder to avoid spamming every hour
            await Ticket.updateOne({ _id: ticket._id }, { $set: { lastReminderSent: twentyFourHoursFromNow } });
        }

        // 2. Find overdue tickets
        const overdueTickets = await Ticket.find({
            dueDate: { $lt: now },
            status: { $ne: 'DONE' },
            isDeleted: false,
            overdueAlertSent: { $ne: true } // Only send once
        }).populate('assignedUsers');

        for (const ticket of overdueTickets) {
            for (const user of ticket.assignedUsers as any) {
                const notif = await Notification.create({
                    recipientId: user._id,
                    organizationId: ticket.organizationId,
                    type: 'OVERDUE',
                    message: `CRITICAL: Ticket "${ticket.title}" is OVERDUE! Sector failure imminent.`,
                    ticketId: ticket._id,
                    title: 'Critical Failure',
                    isRead: false
                });
                if (io) io.to(user._id.toString()).emit('notification', notif);
            }
            await Ticket.updateOne({ _id: ticket._id }, { $set: { overdueAlertSent: true } });
        }

        // 3. Auto-delete notifications older than 5 days
        const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
        await Notification.deleteMany({ createdAt: { $lt: fiveDaysAgo } });
    });
};
