import { Router } from 'express';
import * as metadataController from '../controllers/metadataController';
import { authMiddleware } from '../middlewares/auth';

const router = Router();

router.get('/', authMiddleware, metadataController.getMetadata);
router.post('/', authMiddleware, metadataController.createMetadata);
router.put('/:id', authMiddleware, metadataController.updateMetadata);
router.delete('/:id', authMiddleware, metadataController.deleteMetadata);
router.post('/seed', authMiddleware, metadataController.seedMetadata);

export default router;
