import { Router } from 'express';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../controllers/category.controller';
import { optionalAuth, requireAuth, requireSuperuser } from '../middleware/auth';

// shared by every residence, only the superuser edits them
const router = Router();

router.get('/', optionalAuth, listCategories);
router.post('/', requireAuth, requireSuperuser, createCategory);
router.patch('/:id', requireAuth, requireSuperuser, updateCategory);
router.delete('/:id', requireAuth, requireSuperuser, deleteCategory);

export default router;
