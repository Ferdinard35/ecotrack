import { Router } from 'express';
import { changePassword, login, logout, me, register, resendCode, verifyEmail } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';

const router = Router();

router.post('/register', authLimiter, register);
router.post('/verify-email', authLimiter, verifyEmail);
router.post('/resend-code', authLimiter, resendCode);
router.post('/login', authLimiter, login);
router.post('/logout', requireAuth, logout);
router.get('/me', requireAuth, me);
router.patch('/password', authLimiter, requireAuth, changePassword);

export default router;
