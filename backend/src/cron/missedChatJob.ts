import cron from 'node-cron';
import { Message } from '../models/Message';
import { Chat } from '../models/Chat';
import { User } from '../models/User';
import { sendEmail } from '../services/emailService';

// Runs every 35 minutes
export const startMissedChatJob = () => {
  cron.schedule('*/1 * * * *', async () => {
    console.log('--- [CRON] Checking for unread missed chats (1-min test mode) ---');
    try {
      // For testing: changed to 1 minute, will revert to 2 hours later
      const threshold = new Date(Date.now() - 1 * 60 * 1000); 
      const now = Date.now();
      const oneDayAgo = now - 24 * 60 * 60 * 1000;

      // Find all messages that were sent before threshold, are unread, and email hasn't been sent.
      const unreadMessages = await Message.find({
        createdAt: { $lt: threshold },
        emailSent: false,
      });

      if (unreadMessages.length === 0) {
        console.log('[CRON] No unread messages found older than 1 minute.');
        return;
      }

      console.log(`[CRON] Found ${unreadMessages.length} potential messages to notify.`);

      // Group messages by Chat ID to identify receiver
      const groupedByChatId: Record<string, typeof unreadMessages> = {};
      
      for (const msg of unreadMessages) {
        if (!groupedByChatId[msg.chatId]) {
          groupedByChatId[msg.chatId] = [];
        }
        groupedByChatId[msg.chatId].push(msg);
      }

      // Process each chat group
      for (const [chatId, messages] of Object.entries(groupedByChatId)) {
        const chat = await Chat.findById(chatId);
        
        // Ensure it's a DIRECT chat
        if (!chat || chat.type !== 'DIRECT') {
          console.log(`[CRON] Skipping Chat ${chatId} (Not Direct)`);
          await Message.updateMany(
            { _id: { $in: messages.map(m => m._id) } },
            { $set: { emailSent: true } }
          );
          continue;
        }

        // Get the sender of the first unread message
        const senderId = messages[0].senderId;
        const senderData = await User.findById(senderId);
        
        // Find the receiver from chat members
        const receiverMember = chat.members.find(m => String(m) !== String(senderId));
        if (!receiverMember) continue;

        // Is the receiver in the readBy array of these messages? 
        const trulyUnreadMessages = messages.filter(m => !m.readBy.some(id => String(id) === String(receiverMember)));

        if (trulyUnreadMessages.length === 0) {
           console.log(`[CRON] Chat ${chatId}: Messages already read by recipient.`);
           await Message.updateMany(
            { _id: { $in: messages.map(m => m._id) } },
            { $set: { emailSent: true } }
          );
          continue;
        }

        const receiverId = String(receiverMember);
        const receiver = await User.findById(receiverId);

        if (!receiver || !receiver.email) {
          console.log(`[CRON] Chat ${chatId}: Recipient not found or no email.`);
          await Message.updateMany({ _id: { $in: trulyUnreadMessages.map(m => m._id) } }, { $set: { emailSent: true } });
          continue;
        }

        // Check the daily limits
        const recentEmails = (receiver.lastChatEmailsTracker || []).filter((date: Date) => new Date(date).getTime() > oneDayAgo);
        
        if (recentEmails.length >= 3) {
           console.log(`[CRON] Chat ${chatId}: Daily email limit (3) reached for ${receiver.email}.`);
           await Message.updateMany(
            { _id: { $in: trulyUnreadMessages.map(m => m._id) } },
            { $set: { emailSent: true } }
          );
          continue;
        }

        // We can send the email
        const senderName = senderData ? `${senderData.firstName} ${senderData.lastName}` : messages[0].senderName;
        console.log(`[CRON] Sending notification to ${receiver.email} for messages from ${senderName}...`);
        
        const htmlBody = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f3f4f6;">
            <div style="max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e5e7eb;">
              <div style="background-color: #ffffff; padding: 30px; text-align: center; border-bottom: 1px solid #f3f4f6;">
                <img src="https://infino.in/wp-content/uploads/2024/07/Infino_Logo_Blue-1.png" alt="Infino Logo" style="height: 42px; width: auto; margin-bottom: 10px;">
                <h2 style="margin: 0; color: #111827; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Workspace Activity</h2>
              </div>
              <div style="padding: 40px 30px; background-color: #ffffff;">
                <h3 style="margin-top: 0; color: #1f2937; font-size: 22px; font-weight: 700;">You have unread messages 📩</h3>
                <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin-top: 24px;">Hi <strong>${receiver.firstName}</strong>,</p>
                <div style="background-color: #f8fafc; border-left: 4px solid #3b82f6; padding: 20px; border-radius: 0 8px 8px 0; margin: 24px 0;">
                  <p style="color: #334155; font-size: 16px; line-height: 1.6; margin: 0;">
                    You have received new direct messages from <strong style="color: #111827;">${senderName}</strong>. You haven't seen them yet.
                  </p>
                </div>
                <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                  For your privacy and security, message contents are end-to-end encrypted. Please log in to Infino to read your messages.
                </p>
                <div style="text-align: center; margin-top: 40px; margin-bottom: 10px;">
                  <a href="${process.env.FRONTEND_URL || 'https://app.infino.in'}/#/chats" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: bold; font-size: 16px; box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.2);">
                    Open Infino & Reply
                  </a>
                </div>
              </div>
            </div>
          </body>
          </html>
        `;

        try {
          await sendEmail(
            receiver.email,
            `New unread messages from ${senderName}`,
            htmlBody
          );

          console.log(`[CRON] Email successfully sent to ${receiver.email}`);

          // Mark messages as emailSent
          await Message.updateMany(
            { _id: { $in: trulyUnreadMessages.map(m => m._id) } },
            { $set: { emailSent: true } }
          );

          // Update user's tracking
          recentEmails.push(new Date());
          await User.findByIdAndUpdate(receiverId, {
            $set: { lastChatEmailsTracker: recentEmails }
          });

        } catch (mailError) {
           console.error('[CRON] Failed to send email to', receiver.email, mailError);
        }
      }
    } catch (e) {
      console.error('[CRON] Missed Chat Email Job Error:', e);
    }
  });
};
