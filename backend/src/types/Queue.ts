export enum EmailJobType {
  SEND_WELCOME = 'SEND_WELCOME',
  SEND_INVITE = 'SEND_INVITE',
  SEND_FORGOT_PASSWORD = 'SEND_FORGOT_PASSWORD',
  SEND_VERIFICATION = 'SEND_VERIFICATION',
  UNREAD_MESSAGE_REMINDER = 'UNREAD_MESSAGE_REMINDER'
}

export interface EmailJobData {
  to: string;
  subject: string;
  html: string;
  // Metadata for delayed checks
  userId?: string;
  senderName?: string;
  chatId?: string;
}
