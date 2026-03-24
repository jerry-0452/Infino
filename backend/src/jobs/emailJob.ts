import { emailQueue } from '../queues/emailQueue';
import { EmailJobType } from '../types/Queue';

export const addEmailJob = async (type: EmailJobType, to: string, subject: string, html: string) => {
  await emailQueue.add(type, { to, subject, html });
};
