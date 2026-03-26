import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import { createServer } from 'http';
import path from 'path';
import { connectDB } from './database';
import { errorHandler } from './middlewares/error';
import routes from './routes';
import { initSocket } from './socket';
import './workers/emailWorker';
import { cleanupDeletedTicketsService } from './services/ticketService';
import { startDueDateJob } from './jobs/dueDateJob';
import { startCleanupJobs } from './jobs/cleanup';

startDueDateJob();
startCleanupJobs();


const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 5000;

// Initialize WebSockets
initSocket(server);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Connect to MongoDB
connectDB();

cron.schedule('0 3 * * *', async () => {
  try {
    await cleanupDeletedTicketsService();
  } catch (error) {
    console.error('Ticket cleanup job failed:', error);
  }
});

// API Routes
app.use('/api', routes);

// Global Error Handler
app.use(errorHandler);

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT} [REAL-TIME ENABLED]`);
});
