import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import { 
  generateTicketAI, 
  generateChecklistAI, 
  generateSmartSuggestionsAI,
  getAvailableModels,
  getMyQuotas
} from '../controllers/aiController';

const router = Router();

router.use(authMiddleware);

router.post('/generate-ticket', generateTicketAI);
router.post('/generate-checklist', generateChecklistAI);
router.post('/smart-suggestions', generateSmartSuggestionsAI);
router.get('/models', getAvailableModels);
router.get('/quotas', getMyQuotas);

export default router;
