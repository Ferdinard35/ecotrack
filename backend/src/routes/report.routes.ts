import { Router } from 'express';
import { addComment, listComments, removeUpvote, upvote } from '../controllers/engagement.controller';
import {
  createReport,
  deleteReport,
  getReport,
  listReports,
  updateReport,
} from '../controllers/report.controller';
import { addProgressNote, getStatusHistory, updateStatus } from '../controllers/status.controller';
import { requireAuth, requireResidence, requireResidenceRole } from '../middleware/auth';
import { uploadPhoto } from '../middleware/upload';

// all scoped to the caller's residence
const router = Router();
router.use(requireAuth, requireResidence);

// reports
router.get('/', listReports);
router.post('/', uploadPhoto, createReport);
router.get('/:id', getReport);
router.patch('/:id', uploadPhoto, updateReport);
router.delete('/:id', deleteReport);

// votes
router.post('/:id/upvote', upvote);
router.delete('/:id/upvote', removeUpvote);

// comments
router.get('/:id/comments', listComments);
router.post('/:id/comments', addComment);

// status changes (owner/admin)
router.get('/:id/history', getStatusHistory);
router.patch('/:id/status', requireResidenceRole('admin'), updateStatus);
router.post('/:id/notes', requireResidenceRole('admin'), addProgressNote);

export default router;
