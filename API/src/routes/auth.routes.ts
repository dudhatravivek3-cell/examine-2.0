import { Router } from 'express';
import { login } from '../controllers/auth.controller.js';
import { validateRequest } from '../middleware/validate.middleware.js';

const authRoutes = Router();

authRoutes.post(
  '/login',
  validateRequest({
    body: {
      email: { type: 'email', required: true },
      password: { type: 'string', required: true, trim: false, minLength: 1 },
    },
  }),
  login,
);

export { authRoutes };
