import nodemailer from 'nodemailer';
import { addEmailJob } from '../jobs/emailJob';
import { emailQueue } from '../queues/emailQueue';
import { EmailJobType } from '../types/Queue';
import { verificationTemplate, inviteTemplate, resetPasswordTemplate } from '../templates/emailTemplates';

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.EMAIL_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendEmail = async (to: string | string[], subject: string, html: string) => {
  if (process.env.NODE_ENV === 'test') {
    console.log(`[TEST-MAIL] Sending ${subject} to ${to}`);
    return;
  }
  
  await transporter.sendMail({
    from: `"Infino Registry" <${process.env.EMAIL_USER || 'noreply@infino.com'}>`,
    sender: 'Infino Security Engine',
    replyTo: 'security@infino.com',
    to: Array.isArray(to) ? to.join(', ') : to,
    subject,
    html,
  });
  console.log(`✅ Email sent successfully to ${to}`);
};

const FRONTEND_URL = process.env.FRONTEND_URL || 'https://infino-frontend.onrender.com';

export const sendInviteEmail = async (email: string, token: string): Promise<void> => {
  const link = `${FRONTEND_URL}/#/accept-invite?token=${token}`;
  const subject = "You're invited to Infino 🚀";
  const html = inviteTemplate(link, 'A workspace member');
  
  await addEmailJob(EmailJobType.SEND_INVITE, email, subject, html);
};

export const sendVerificationEmail = async (email: string, token: string): Promise<void> => {
  const link = `${FRONTEND_URL}/#/verify-email?token=${token}`;
  const subject = 'Verify your Infino email';
  const html = verificationTemplate(link);
  
  try {
    await sendEmail(email, subject, html);
    console.log(`✅ Verification email sent directly to ${email}`);
  } catch (error: any) {
    console.error(`❌ Failed to send verification email directly: ${error.message}`);
    // Fallback to queue if direct fails
    await addEmailJob(EmailJobType.SEND_VERIFICATION, email, subject, html);
  }
};

export const sendResetPasswordEmail = async (email: string, token: string): Promise<void> => {
  const link = `${FRONTEND_URL}/#/reset-password?token=${token}`;
  const subject = 'Reset your Infino password';
  const html = resetPasswordTemplate(link);
  
  await addEmailJob(EmailJobType.SEND_FORGOT_PASSWORD, email, subject, html);
};

export const sendShareTicketEmail = async (emails: string[], ticketTitle: string, shareLink: string, message?: string): Promise<void> => {
  const subject = `Collaborate on Ticket: ${ticketTitle} 🎫`;
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
      <h2 style="color: #1e293b; margin-top: 0;">Infino Ticket Sharing</h2>
      <p style="color: #475569; font-size: 16px; line-height: 1.5;">You have been invited to collaborate on the ticket: <strong>${ticketTitle}</strong></p>
      ${message ? `<div style="background: #f8fafc; padding: 16px; border-left: 4px solid #3b82f6; margin: 20px 0; font-style: italic; color: #334155;">"${message}"</div>` : ''}
      <a href="${shareLink}" style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; margin-top: 10px;">
        View Ticket Details
      </a>
      <p style="color: #94a3b8; font-size: 12px; margin-top: 30px; border-top: 1px solid #f1f5f9; pt: 10px;">This is an automated share invitation from Infino Enterprise.</p>
    </div>
  `;
  
  await addEmailJob(EmailJobType.SEND_INVITE, emails.join(','), subject, html);
};

export const scheduleUnreadMessageReminder = async (recipient: any, senderName: string, chatId: string): Promise<void> => {
  const subject = `New message on Infino from ${senderName} 📩`;
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; background: #ffffff;">
      <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">New Connection on Infino 🚀</h2>
      <p style="color: #475569; font-size: 16px; line-height: 1.6;">Hi ${recipient.firstName},</p>
      <p style="color: #475569; font-size: 16px; line-height: 1.6;">You have a new message waiting for you from <strong style="color: #2563eb;">${senderName}</strong>.</p>
      <div style="background: #f8fafc; padding: 20px; border-radius: 12px; border-left: 4px solid #2563eb; margin: 24px 0;">
        <p style="color: #334155; margin: 0; font-style: italic; font-size: 15px;">"Hey, I sent you a message on Infino. Check it out when you're back!"</p>
      </div>
      <p style="color: #475569; font-size: 16px; line-height: 1.6;">The security of your conversations is our priority. Your messages are end-to-end encrypted and can only be read by you.</p>
      <a href="${FRONTEND_URL}/#/chat" style="display: inline-block; background-color: #2563eb; color: white; padding: 14px 28px; border-radius: 10px; text-decoration: none; font-weight: bold; margin-top: 24px; box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.2);">
        View Message on Infino
      </a>
      <p style="color: #94a3b8; font-size: 12px; margin-top: 32px; border-top: 1px solid #f1f5f9; padding-top: 20px;">
        This automated notification was sent because you have unread messages from the last 30 minutes. 
        You can manage your notification preferences in the app settings.
      </p>
    </div>
  `;
  
  // Use BullMQ delay (30 mins = 1800000 ms)
  // We use a unique job ID to avoid duplicate emails from the same chat
  const jobId = `unread_${recipient._id}_${chatId}`;
  await emailQueue.add(EmailJobType.UNREAD_MESSAGE_REMINDER, 
    { to: recipient.email, subject, html, userId: recipient._id, senderName, chatId },
    { delay: 30 * 60 * 1000, jobId, removeOnComplete: true }
  );
};

export const cancelUnreadMessageReminder = async (userId: string, chatId: string): Promise<void> => {
  const jobId = `unread_${userId}_${chatId}`;
  const job = await emailQueue.getJob(jobId);
  if (job) {
    await job.remove();
    console.log(`❌ Cancelled unread message reminder for user ${userId} in chat ${chatId}`);
  }
};
