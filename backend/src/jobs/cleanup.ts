import cron from 'node-cron';
import { Ticket } from '../models/Ticket';
import { ActivityLog } from '../models/ActivityLog';
import { Message } from '../models/Message';
import { subDays } from 'date-fns';

/**
 * DAILY CLEANUP TASK
 * Runs at midnight (00:00)
 */
export const startCleanupJobs = () => {
  cron.schedule('0 0 * * *', async () => {
    console.log('[CLEANUP] Starting daily maintenance...');
    
    try {
      // 1. Activity log cleanup (5 days)
      const fiveDaysAgo = subDays(new Date(), 5);
      
      const ticketsToClean = await Ticket.find({
        status: { $in: ['DONE', 'DONE (MISSION COMPLETED)', 'REOPENED', 'TO DO', 'IN PROGRESS'] }
      }).select('_id');

      const ticketIds = ticketsToClean.map(t => t._id);

      const deletedLogs = await ActivityLog.deleteMany({
        ticketId: { $in: ticketIds },
        createdAt: { $lt: fiveDaysAgo }
      });

      console.log(`[CLEANUP] Deleted ${deletedLogs.deletedCount} activity logs older than 5 days.`);

      // 2. Chat message cleanup (30 days) — messages stay in user's local IndexedDB
      const thirtyDaysAgo = subDays(new Date(), 30);
      const deletedMessages = await Message.deleteMany({
        createdAt: { $lt: thirtyDaysAgo }
      });

      console.log(`[CLEANUP] Deleted ${deletedMessages.deletedCount} chat messages older than 30 days from MongoDB.`);
      
    } catch (error) {
      console.error('[CLEANUP] Maintenance failed:', error);
    }
  });

  console.log('[CLEANUP] Cleanup cron service starting...');
};
