export enum EmailJobType {
  SEND_WELCOME = 'SEND_WELCOME',
  SEND_INVITE = 'SEND_INVITE',
  SEND_FORGOT_PASSWORD = 'SEND_FORGOT_PASSWORD',
  SEND_VERIFICATION = 'SEND_VERIFICATION'
}

export interface EmailJobData {
  to: string;
  subject: string;
  html: string;
}
