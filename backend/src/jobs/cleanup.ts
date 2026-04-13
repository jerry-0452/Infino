import cron from 'node-cron';
import { Ticket } from '../models/Ticket';
import { ActivityLog } from '../models/ActivityLog';
import { Message } from '../models/Message';
import { subDays } from 'date-fns';
import { TicketColumn } from '../models/TicketColumn';
import { isDoneWorkflowStatus } from '../utils/ticketInsights';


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

/**
 * HOURLY AUTO-BACKLOG TASK
 * Returns expired sprint tickets to the project's default backlog column
 */
export const startAutoBacklogJob = () => {
  cron.schedule('0 * * * *', async () => {
    console.log('[AUTO-BACKLOG] Checking for expired sprint tickets...');
    
    try {
      const now = new Date();
      
      // Find all tickets that belong to a sprint but have passed their due date and aren't 'DONE'
      const expiredTickets = await Ticket.find({
        sprintId: { $ne: null },
        dueDate: { $lt: now },
        isDeleted: false
      }).lean();

      // Filter out tickets that match 'DONE' statuses (calculated via helper)
      const trulyExpired = expiredTickets.filter(t => !isDoneWorkflowStatus(t.status));

      if (trulyExpired.length === 0) return;

      const ticketIds = trulyExpired.map(t => t._id);
      const uniqueProjects = [...new Set(trulyExpired.map(t => String(t.projectId)))];

      for (const projectId of uniqueProjects) {
        // Find default 'To Do' column for this project
        let toDoColumn = await TicketColumn.findOne({
          projectId,
          name: { $regex: /^to\s*do$/i }
        }).lean();

        if (!toDoColumn) {
          toDoColumn = await TicketColumn.findOne({ projectId }).sort({ order: 1 }).lean();
        }

        const projectTicketIds = trulyExpired
          .filter(t => String(t.projectId) === projectId)
          .map(t => t._id);

        await Ticket.updateMany(
          { _id: { $in: projectTicketIds } },
          { 
            $set: { 
              sprintId: null,
              columnId: toDoColumn?._id || undefined,
              backlogReason: 'REMOVED_FROM_SPRINT',
              backlogSummary: 'Sprint authorization expired. Task automatically returned to project backlog.'
            }
          }
        );
      }

      console.log(`[AUTO-BACKLOG] Successfully returned ${trulyExpired.length} tickets to backlog across ${uniqueProjects.length} projects.`);
      
    } catch (error) {
      console.error('[AUTO-BACKLOG] Job failed:', error);
    }
  });

  console.log('[AUTO-BACKLOG] Sprint expiry monitor starting...');
};

