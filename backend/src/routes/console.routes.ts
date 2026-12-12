import { Router } from 'express';
import * as c from '../controllers/console.controller';
import { requireAuth, requireSuperuser } from '../middleware/auth';

// /api/console (superuser)
const router = Router();
router.use(requireAuth, requireSuperuser);

router.get('/residences', c.listResidences);
router.get('/residences/duplicates', c.duplicates);
router.get('/residences/:id', c.getResidence);
router.patch('/residences/:id', c.setVerified);
router.delete('/residences/:id', c.deleteResidence);
router.get('/residences/:id/members', c.members);
router.patch('/residences/:id/members/:membershipId', c.setMemberRole);
router.delete('/residences/:id/members/:membershipId', c.removeMember);
router.post('/residences/:id/requests/:membershipId/approve', c.approveRequest);
router.post('/residences/:id/requests/:membershipId/reject', c.rejectRequest);
router.get('/categories/usage', c.categoryStats);
router.get('/accounts', c.listAccounts);
router.patch('/accounts/:userId', c.setSuspended);
router.delete('/accounts/:userId', c.deleteAccount);

export default router;
