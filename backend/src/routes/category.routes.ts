import { Router } from 'express';
import { createShared, deleteShared, listCategories, updateShared } from '../controllers/category.controller';
import { optionalAuth, requireAuth, requireSuperuser } from '../middleware/auth';

// /api/categories: the shared list, only the platform account edits it.
// a residence's own categories live under /api/residence/categories
const router = Router();

router.get('/', optionalAuth, listCategories);
router.post('/', requireAuth, requireSuperuser, createShared);
router.patch('/:id', requireAuth, requireSuperuser, updateShared);
router.delete('/:id', requireAuth, requireSuperuser, deleteShared);

export default router;
