import { Router } from 'express';
import * as categories from '../controllers/category.controller';
import * as c from '../controllers/residence.controller';
import { getResidenceAdminStats } from '../controllers/stats.controller';
import { requireAuth, requireResidence, requireResidenceRole } from '../middleware/auth';

// /api/residences
export const residencesRouter = Router();

residencesRouter.get('/invite/:code', c.previewInvite); // public, used by /join/:code
residencesRouter.use(requireAuth);
residencesRouter.get('/nearby', c.nearby);
residencesRouter.get('/search', c.search);
residencesRouter.post('/check-duplicates', c.checkDuplicates);
residencesRouter.post('/', c.create);
residencesRouter.post('/join', c.joinWithInvite);
residencesRouter.post('/:id/join', c.requestToJoin);
residencesRouter.delete('/requests/mine', c.cancelRequest);

// /api/residence (the user's own)
export const residenceRouter = Router();

residenceRouter.use(requireAuth, requireResidence);
residenceRouter.get('/', c.getCurrent);
residenceRouter.post('/leave', c.leave);

// owner + admins
const admin = requireResidenceRole('admin');
residenceRouter.get('/stats', admin, getResidenceAdminStats);
residenceRouter.post('/invite', admin, c.regenerateInvite);
residenceRouter.get('/residents', admin, c.listResidents);
residenceRouter.delete('/residents/:membershipId', admin, c.removeResident);
residenceRouter.get('/requests', admin, c.listRequests);
residenceRouter.post('/requests/:membershipId/approve', admin, c.approveRequest);
residenceRouter.post('/requests/:membershipId/reject', admin, c.rejectRequest);

// owner
const owner = requireResidenceRole('owner');
residenceRouter.patch('/', owner, c.updateCurrent);
residenceRouter.patch('/residents/:membershipId/role', owner, c.setRole);
residenceRouter.post('/transfer', owner, c.transferOwnership);
residenceRouter.post('/close', owner, c.closeResidence);
residenceRouter.get('/categories', owner, categories.listOwn);
residenceRouter.post('/categories', owner, categories.createOwn);
residenceRouter.patch('/categories/:id', owner, categories.updateOwn);
residenceRouter.delete('/categories/:id', owner, categories.deleteOwn);
residenceRouter.post('/categories/:id/approve', owner, categories.approve);
residenceRouter.post('/categories/:id/reject', owner, categories.reject);
