import { Queue } from 'bullmq';
import { redisConfig } from '../config/redis';

export const emailQueue = new Queue('emailQueue', {
  connection: redisConfig,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: true,
  },
});
