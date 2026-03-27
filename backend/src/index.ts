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

const app = express();
const server = createServer(app);
const PORT = Number(process.env.PORT) || 5000;

initSocket(server);

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Organization-Id'],
  credentials: true,
}));

// Additional preflight request handler for Express 5.x compatibility
app.options('(.*)', cors() as any);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Health Check Routes
app.get('/', (req, res) => res.status(200).json({ status: 'live', service: 'Infino Backend' }));
app.get('/health', (req, res) => res.status(200).send('OK'));

app.use('/api', routes);
app.use(errorHandler);

const startServer = async () => {
  try {
    console.log("PORT from env:", process.env.PORT);
    await connectDB();
    console.log('✅ MongoDB connected');
    
    startDueDateJob();
    startCleanupJobs();

    cron.schedule('0 3 * * *', async () => {
      try {
        await cleanupDeletedTicketsService();
      } catch (error) {
        console.error('Cleanup job failed:', error);
      }
    });

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Startup failed:', error);
    process.exit(1);
  }
};

startServer();
