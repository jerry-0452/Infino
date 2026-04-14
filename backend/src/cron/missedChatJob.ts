import cron from 'node-cron';
import { Message } from '../models/Message';
import { Chat } from '../models/Chat';
import { User } from '../models/User';
import { sendEmail } from '../services/emailService';

// Runs every 35 minutes
export const startMissedChatJob = () => {
  cron.schedule('*/35 * * * *', async () => {
    try {
      // Current time minus 2 hours
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

      // Find all messages that were sent before 2 hours, are unread, and email hasn't been sent.
      const unreadMessages = await Message.find({
        createdAt: { $lt: twoHoursAgo },
        emailSent: false,
      });

      if (unreadMessages.length === 0) return;

      // Group messages by Chat ID to identify receiver
      // Since it's direct chat, the members array will contain senderId and receiverId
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
          // If it's a group, we just mark as true to prevent re-evaluating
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
        // We only care about messages where receiver hasn't read them.
        const trulyUnreadMessages = messages.filter(m => !m.readBy.some(id => String(id) === String(receiverMember)));

        if (trulyUnreadMessages.length === 0) {
           await Message.updateMany(
            { _id: { $in: messages.map(m => m._id) } },
            { $set: { emailSent: true } }
          );
          continue;
        }

        const receiverId = String(receiverMember);
        const receiver = await User.findById(receiverId);

        if (!receiver) continue;

        // Check the daily limits
        const now = Date.now();
        const oneDayAgo = now - 24 * 60 * 60 * 1000;
        
        // Clean up tracker array to only include last 24h
        const recentEmails = (receiver.lastChatEmailsTracker || []).filter((date: Date) => new Date(date).getTime() > oneDayAgo);
        
        if (recentEmails.length >= 3) {
           // Limit reached for today. We mark the messages as sent so they don't spam tomorrow.
           await Message.updateMany(
            { _id: { $in: trulyUnreadMessages.map(m => m._id) } },
            { $set: { emailSent: true } }
          );
          continue;
        }

        // We can send the email
        const senderName = senderData ? `${senderData.firstName} ${senderData.lastName}` : messages[0].senderName;
        
        const htmlBody = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f3f4f6;">
            <div style="max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e5e7eb;">
              
              <!-- Header with Logo -->
              <div style="background-color: #ffffff; padding: 30px; text-align: center; border-bottom: 1px solid #f3f4f6;">
                <img src="https://i.ibb.co/KV05pBM/logo.png" alt="Infino Logo" style="height: 48px; width: auto; margin-bottom: 10px;" onerror="this.onerror=null; this.src='https://infino-frontend.onrender.com/icons/icon-192x192.png'; this.style.height='48px';">
                <h2 style="margin: 0; color: #111827; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Infino Workspace</h2>
              </div>
              
              <!-- Content Body -->
              <div style="padding: 40px 30px; background-color: #ffffff;">
                <h3 style="margin-top: 0; color: #1f2937; font-size: 22px; font-weight: 700;">You have unread messages 📩</h3>
                
                <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin-top: 24px;">
                  Hi <strong>${receiver.firstName}</strong>,
                </p>
                
                <div style="background-color: #f8fafc; border-left: 4px solid #3b82f6; padding: 20px; border-radius: 0 8px 8px 0; margin: 24px 0;">
                  <p style="color: #334155; font-size: 16px; line-height: 1.6; margin: 0;">
                    You have received new direct messages from <strong style="color: #111827;">${senderName}</strong> roughly 2 hours ago. You haven't seen or replied to them yet.
                  </p>
                </div>
                
                <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                  For your privacy and security, message contents are end-to-end encrypted and are not included in this email. Please log in to Infino to decrypt and read your messages securely.
                </p>
                
                <!-- Call to Action -->
                <div style="text-align: center; margin-top: 40px; margin-bottom: 10px;">
                  <a href="${process.env.FRONTEND_URL || 'https://infino-frontend.onrender.com'}/#/chats" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: bold; font-size: 16px; box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.2); transition: all 0.2s;">
                    Open Infino & Reply
                  </a>
                </div>
              </div>
              
              <!-- Footer -->
              <div style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
                <p style="margin: 0; font-size: 13px; color: #6b7280; line-height: 1.5;">
                  This is an automated notification from Infino Enterprise.<br>
                  We securely process your chats without reading them.
                </p>
                <div style="margin-top: 15px;">
                  <a href="#" style="color: #9ca3af; font-size: 12px; text-decoration: none; margin: 0 10px;">Privacy Policy</a> &bull; 
                  <a href="#" style="color: #9ca3af; font-size: 12px; text-decoration: none; margin: 0 10px;">Help Center</a>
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
           console.error('[CRON] Failed to send chat notification email to', receiver.email, mailError);
        }
      }
    } catch (e) {
      console.error('[CRON] Missed Chat Email Job Error:', e);
    }
  });
};
