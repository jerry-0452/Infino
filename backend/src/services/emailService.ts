import nodemailer from 'nodemailer';
import { addEmailJob } from '../jobs/emailJob';
import { emailQueue } from '../queues/emailQueue';
import { EmailJobType } from '../types/Queue';
import { verificationTemplate, inviteTemplate, resetPasswordTemplate } from '../templates/emailTemplates';

const emailPort = parseInt(process.env.EMAIL_PORT || '587');
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.zoho.in',
  port: emailPort,
  secure: emailPort === 465, // Use SSL for port 465
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  connectionTimeout: 10000, // 10 seconds
});

export const sendEmail = async (to: string | string[], subject: string, html: string) => {
  if (process.env.NODE_ENV === 'test') {
    console.log(`[TEST-MAIL] Sending ${subject} to ${to}`);
    return;
  }
  
  try {
    const fromAddress = process.env.EMAIL_FROM || `"Infino" <${process.env.EMAIL_USER || 'noreply@getinfino.online'}>`;
    await transporter.sendMail({
      from: fromAddress,
      sender: 'Infino Engine',
      replyTo: 'support@getinfino.online',
      to: Array.isArray(to) ? to.join(', ') : to,
      subject,
      html,
    });
    console.log(`✅ Email sent successfully to ${to}`);
  } catch (error: any) {
    console.error(`❌ SMTP Error sending to ${to}:`, error.message);
    if (error.code === 'ECONNREFUSED') {
      console.error('   Hint: Could not connect to SMTP host. Check host/port.');
    } else if (error.code === 'EAUTH') {
      console.error('   Hint: Authentication failed. Check EMAIL_USER/EMAIL_PASS.');
    }
    throw error;
  }
};

const FRONTEND_URL = process.env.FRONTEND_URL || 'https://getinfino.online';

export const sendInviteEmail = async (email: string, token: string): Promise<void> => {
  const link = `${FRONTEND_URL}/accept-invite?token=${token}`;
  const subject = "You're invited to Infino 🚀";
  const html = inviteTemplate(link, 'A workspace member');
  
  await addEmailJob(EmailJobType.SEND_INVITE, email, subject, html);
};

export const sendVerificationEmail = async (email: string, token: string): Promise<void> => {
  const link = `${FRONTEND_URL}/verify-email?token=${token}`;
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
  const link = `${FRONTEND_URL}/reset-password?token=${token}`;
  const subject = 'Reset your Infino password';
  const html = resetPasswordTemplate(link);
  
  console.log(`[DEBUG] Attempting to send reset email to ${email} directly...`);
  try {
    await sendEmail(email, subject, html);
    console.log(`✅ Reset password email sent directly to ${email}`);
  } catch (error: any) {
    console.error(`❌ Failed to send reset email directly: ${error.message}`);
    // Queue as fallback
    await addEmailJob(EmailJobType.SEND_FORGOT_PASSWORD, email, subject, html);
  }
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

/* DISABLED: Migrated to Zero-Redis Cron Job
export const scheduleUnreadMessageReminder = async (recipient: any, senderName: string, chatId: string): Promise<void> => {
  ...
};
*/

// DISABLED: Migrated to Zero-Redis Cron Job
export const cancelUnreadMessageReminder = async (userId: string, chatId: string): Promise<void> => {};
