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

export default router;
