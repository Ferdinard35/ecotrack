import { Router } from 'express';
import { getMeta } from '../controllers/meta.controller';
import { getStats } from '../controllers/stats.controller';
import { requireAuth, requireResidence } from '../middleware/auth';
import authRoutes from './auth.routes';
import categoryRoutes from './category.routes';
import commentRoutes from './comment.routes';
import consoleRoutes from './console.routes';
import reportRoutes from './report.routes';
import { residenceRouter, residencesRouter } from './residence.routes';

const router = Router();

router.get('/meta', getMeta);
router.get('/stats', requireAuth, requireResidence, getStats);

router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/residences', residencesRouter);
router.use('/residence', residenceRouter);
router.use('/reports', reportRoutes);
router.use('/comments', commentRoutes);
router.use('/console', consoleRoutes);

export default router;
