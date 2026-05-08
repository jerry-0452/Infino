import { addEmailJob } from '../jobs/emailJob';
import { emailQueue } from '../queues/emailQueue';
import { EmailJobType } from '../types/Queue';
import { verificationTemplate, inviteTemplate, resetPasswordTemplate } from '../templates/emailTemplates';

const RESEND_API_KEY = process.env.RESEND_API_KEY;

export const sendEmail = async (to: string | string[], subject: string, html: string) => {
  if (process.env.NODE_ENV === 'test') {
    console.log(`[TEST-MAIL] Sending ${subject} to ${to}`);
    return;
  }
  
  try {
    const fromAddress = process.env.EMAIL_FROM || 'Infino <noreply@getinfino.online>';
    
    if (!RESEND_API_KEY) {
      console.error('❌ RESEND_API_KEY is not defined in environment variables');
      return;
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
        reply_to: 'support@getinfino.online',
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(JSON.stringify(error));
    }

    console.log(`✅ Email sent successfully to ${to}`);
  } catch (error: any) {
    console.error(`❌ Error sending email to ${to}:`, error.message);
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
  
  await addEmailJob(EmailJobType.SEND_VERIFICATION, email, subject, html);
};

export const sendResetPasswordEmail = async (email: string, token: string): Promise<void> => {
  const link = `${FRONTEND_URL}/reset-password?token=${token}`;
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

/* DISABLED: Migrated to Zero-Redis Cron Job
export const scheduleUnreadMessageReminder = async (recipient: any, senderName: string, chatId: string): Promise<void> => {
  ...
};
*/

// DISABLED: Migrated to Zero-Redis Cron Job
export const cancelUnreadMessageReminder = async (userId: string, chatId: string): Promise<void> => {};
