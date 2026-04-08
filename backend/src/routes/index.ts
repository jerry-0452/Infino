import { Router } from 'express';
import authRoutes from './authRoutes';
import ticketRoutes from './ticketRoutes';
import organizationRoutes from './organizationRoutes';
import projectRoutes from './projectRoutes';
import columnRoutes from './columnRoutes';
import groupRoutes from './groupRoutes';
import shareRoutes from './shareRoutes';
import sprintRoutes from './sprintRoutes';
import collaborationRoutes from './collaborationRoutes';
import notificationRoutes from './notificationRoutes';
import aiRoutes from './aiRoutes';
import boardRoutes from './boardRoutes';
import uploadRoutes from './uploadRoutes';
import metadataRoutes from './metadataRoutes';
import userRoutes from './userRoutes';
import chatRoutes from './chatRoutes';
import keyRoutes from './keyRoutes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/tickets', ticketRoutes);
router.use('/organizations', organizationRoutes);
router.use('/projects', projectRoutes);
router.use('/columns', columnRoutes);
router.use('/groups', groupRoutes);
router.use('/shares', shareRoutes);
router.use('/sprints', sprintRoutes);
router.use('/collaboration', collaborationRoutes);
router.use('/notifications', notificationRoutes);
router.use('/ai', aiRoutes);
router.use('/boards', boardRoutes);
router.use('/upload', uploadRoutes);
router.use('/metadata', metadataRoutes);
router.use('/users', userRoutes);
router.use('/chats', chatRoutes);
router.use('/keys', keyRoutes);

// Catch-all for 404s on API routes
router.use((req, res) => {
  console.log(`[404] No route found for ${req.method} ${req.originalUrl}`);
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} not found` });
});

export default router;
