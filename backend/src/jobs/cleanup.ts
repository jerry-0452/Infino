import cron from 'node-cron';
import { Ticket } from '../models/Ticket';
import { ActivityLog } from '../models/ActivityLog';
import { subDays } from 'date-fns';

/**
 * DAILY CLEANUP TASK
 * Runs at midnight (00:00)
 */
export const startCleanupJobs = () => {
  cron.schedule('0 0 * * *', async () => {
    console.log('[CLEANUP] Starting daily activity log maintenance...');
    
    try {
      // 1. Find all tickets that are DONE or LIVE
      // Standard logic: delete logs older than 5 days for these tickets
      const fiveDaysAgo = subDays(new Date(), 5);
      
      const ticketsToClean = await Ticket.find({
        status: { $in: ['DONE', 'DONE (MISSION COMPLETED)', 'REOPENED', 'TO DO', 'IN PROGRESS'] } // All tickets basically, user said "live or close"
      }).select('_id');

      const ticketIds = ticketsToClean.map(t => t._id);

      const deletedLogs = await ActivityLog.deleteMany({
        ticketId: { $in: ticketIds },
        createdAt: { $lt: fiveDaysAgo }
      });

      console.log(`[CLEANUP] Deleted ${deletedLogs.deletedCount} activity logs older than 5 days.`);

      // 2. Permanent deletion of tickets deleted > 25 days ago (Mongoose TTL handles this, but let's be explicit if needed)
      // Actually Mongoose TTL index is better for performance.
      
    } catch (error) {
      console.error('[CLEANUP] Maintenance failed:', error);
    }
  });

  console.log('[CLEANUP] Cleanup cron service starting...');
};
