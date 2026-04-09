import { Worker, Job } from 'bullmq';
import { redisConfig } from '../config/redis';
import { sendEmail } from '../services/emailService';
import { EmailJobData, EmailJobType } from '../types/Queue';
import { Message } from '../models/Message';
import { User } from '../models/User';

export const emailWorker = new Worker(
  'emailQueue',
  async (job: Job<EmailJobData>) => {
    const { to, subject, html, userId, chatId } = job.data;
    
    // If it's an unread message reminder, check if it's still unread
    if (job.name === EmailJobType.UNREAD_MESSAGE_REMINDER && userId && chatId) {
      const recipient = await User.findById(userId) as any;
      if (recipient?.isOnline) {
        console.log(`Skipping reminder for ${to}: User is back online.`);
        return;
      }

      const unreadCount = await Message.countDocuments({
        chatId,
        senderId: { $ne: userId },
        readBy: { $ne: userId },
        isDeleted: false
      });

      if (unreadCount === 0) {
        console.log(`Skipping reminder for ${to}: No unread messages in chat ${chatId}.`);
        return;
      }
      console.log(`Sending reminder to ${to}: ${unreadCount} messages unread.`);
    }

    console.log(`Processing ${job.name} (ID: ${job.id}) for ${to}`);

    try {
      await sendEmail(to, subject, html);
    } catch (error: any) {
      console.error(`Failed to send email to ${to}: ${error.message}`);
      throw error;
    }
  },  { 
    connection: redisConfig as any, 
    concurrency: 5,
    limiter: {
      max: 10,
      duration: 1000,
    }
  }
);

emailWorker.on('completed', (job) => {
  console.log(`Email job ${job.id} [${job.name}] completed successfully.`);
});

emailWorker.on('failed', (job, err) => {
  console.error(`Email job ${job?.id} [${job?.name}] CRITICAL FAILURE: ${err.message}`);
});
