import { Router } from 'express';
import { deleteComment, updateComment } from '../controllers/engagement.controller';
import { requireAuth, requireResidence } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireResidence);

router.patch('/:commentId', updateComment);
router.delete('/:commentId', deleteComment);

export default router;
