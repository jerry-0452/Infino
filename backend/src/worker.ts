import dotenv from 'dotenv';
dotenv.config();

import { connectDB } from './database';
import './workers/emailWorker';


console.log('👷 Background Worker process is starting...');

connectDB().then(() => {
  console.log('✅ Connected to DB. Worker is ready to process jobs.');
}).catch((err) => {
  console.error('❌ Failed to connect to DB for worker:', err);
  process.exit(1);
});
