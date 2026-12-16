import { Request, Response } from 'express';
import { loginAdmin } from '../services/auth.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

export const login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body as { email: string; password: string };
  const result = await loginAdmin(email, password);

  sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful',
    data: result,
  });
});
