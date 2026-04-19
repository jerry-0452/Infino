import cron from 'node-cron';
import { Message } from '../models/Message';
import { Chat } from '../models/Chat';
import { User } from '../models/User';
import { sendEmail } from '../services/emailService';

// Runs every 35 minutes
export const startMissedChatJob = () => {
  cron.schedule('*/30 * * * *', async () => {
    console.log('--- [CRON] Checking for unread missed chats (30-min interval) ---');
    try {
      // Threshold: 2 hours ago
      const threshold = new Date(Date.now() - 2 * 60 * 60 * 1000); 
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
        
        // Try to get a decrypted snippet of the latest message
        let latestSnippet = 'New messages are waiting for you.';
        const latestMsg = trulyUnreadMessages[trulyUnreadMessages.length - 1];
        
        if (latestMsg.type === 'TEXT' && latestMsg.message) {
            if (latestMsg.encrypted && latestMsg.iv && !latestMsg.encryptedKeys) {
                try {
                    const { decrypt } = require('../utils/crypto');
                    const plain = decrypt({ content: latestMsg.message, iv: latestMsg.iv });
                    if (plain) latestSnippet = plain.substring(0, 150) + (plain.length > 150 ? '...' : '');
                } catch (e) {
                    latestSnippet = 'You have received an encrypted message.';
                }
            } else if (!latestMsg.encrypted) {
                latestSnippet = latestMsg.message.substring(0, 150) + (latestMsg.message.length > 150 ? '...' : '');
            } else if (latestMsg.encryptedKeys) {
                latestSnippet = 'You have received an end-to-end encrypted message.';
            }
        } else if (latestMsg.type !== 'TEXT') {
            latestSnippet = `Sent you a ${latestMsg.type.toLowerCase()}.`;
        }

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
              <div style="background-color: #1c3156; padding: 40px 30px; text-align: center;">
                <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 900; letter-spacing: -1px; text-transform: uppercase;">INFINO</h1>
                <p style="margin: 5px 0 0 0; color: #bfdbfe; font-size: 12px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; opacity: 0.8;">Workspace Notification</p>
              </div>
              <div style="padding: 40px 30px; background-color: #ffffff;">
                <h3 style="margin-top: 0; color: #1f2937; font-size: 22px; font-weight: 700;">${senderName} sent you a message 📩</h3>
                <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin-top: 24px;">Hi <strong>${receiver.firstName}</strong>,</p>
                <div style="background-color: #f8fafc; border-left: 4px solid #3b82f6; padding: 20px; border-radius: 4px; margin: 24px 0;">
                  <p style="color: #334155; font-size: 15px; line-height: 1.6; margin: 0; font-style: italic;">
                    "${latestSnippet.replace(/<[^>]*>?/gm, '').trim()}"
                  </p>
                  <p style="color: #64748b; font-size: 11px; margin-top: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">
                    — SENT BY ${senderName.toUpperCase()}
                  </p>
                </div>
                <p style="color: #6b7280; font-size: 14px; line-height: 1.6;">
                  Log in to your Infino workspace to view the full conversation and respond.
                </p>
                <div style="text-align: center; margin-top: 40px; margin-bottom: 10px;">
                  <a href="${process.env.FRONTEND_URL || 'https://getinfino.online'}/chats" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: bold; font-size: 16px; box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.2);">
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
