import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import { createServer } from 'http';
import path from 'path';
import { connectDB } from './database';
import { errorHandler } from './middlewares/error';
import rateLimit from 'express-rate-limit';
import routes from './routes';
import { initSocket } from './socket';
import { initMediasoupWorker } from './utils/mediasoup';
import './workers/emailWorker';
import { cleanupDeletedTicketsService } from './services/ticketService';
import { startDueDateJob } from './jobs/dueDateJob';
import { startCleanupJobs, startAutoBacklogJob } from './jobs/cleanup';
import { startMissedChatJob } from './cron/missedChatJob';


const app = express();
app.set('trust proxy', 1); // Trust Render proxy
const server = createServer(app);
const PORT = Number(process.env.PORT) || 5000;
const isProd = process.env.NODE_ENV === 'production';
const allowAllCors = process.env.CORS_ALLOW_ALL === 'true' || !isProd;
const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  [
    'https://getinfino.online',
    'https://www.getinfino.online',
    process.env.FRONTEND_URL,
    'https://infino.co',
    'http://localhost:5173',
    'http://localhost:3000'
  ].filter(Boolean).join(',')
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

initSocket(server);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowAllCors) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('CORS policy blocked this origin'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Organization-Id', 'X-Requested-With', 'Accept', 'Origin'],
  exposedHeaders: ['Content-Length', 'Content-Type'],
  credentials: true
}));

// ─── Rate Limiting: Prevent Request Floods ───
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', limiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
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
    
    await initMediasoupWorker();
    console.log('✅ Mediasoup worker initialized');
    
    startDueDateJob();
    startCleanupJobs();
    startAutoBacklogJob();
    startMissedChatJob();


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
