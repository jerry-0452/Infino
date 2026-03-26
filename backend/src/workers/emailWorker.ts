import { Worker, Job } from 'bullmq';
import { redisConfig } from '../config/redis';
import { sendEmail } from '../services/emailService';
import { EmailJobData } from '../types/Queue';

export const emailWorker = new Worker(
  'emailQueue',
  async (job: Job<EmailJobData>) => {
    const { to, subject, html } = job.data;
    console.log(`Processing ${job.name} (ID: ${job.id}) for ${to}`);

    try {
      await sendEmail(to, subject, html);
    } catch (error: any) {
      console.error(`Failed to send email to ${to}: ${error.message}`);
      throw error; // Exponential backoff handled by BullMQ
    }
  },
  { 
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
