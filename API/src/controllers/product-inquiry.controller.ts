import { Request, Response } from 'express';
import { InquiryStatus } from '../models/product-inquiry.model.js';
import {
  CreateInquiryInput,
  createProductInquiry,
  getProductInquiryById,
  ListInquiriesQuery,
  listProductInquiries,
  setProductInquiryStatus,
} from '../services/product-inquiry.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

export const submitPublicInquiry = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const payload = req.body as CreateInquiryInput;
    const receipt = await createProductInquiry(payload);

    sendSuccess(res, {
      statusCode: 201,
      message: 'Your product inquiry has been submitted successfully',
      data: {
        inquiry: receipt,
      },
    });
  },
);

export const listAdminInquiries = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const validatedQuery = (res.locals['validated']?.['query'] ?? {}) as ListInquiriesQuery;
    const result = await listProductInquiries(validatedQuery);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product inquiries retrieved successfully',
      data: {
        inquiries: result.items,
      },
      meta: result.meta,
    });
  },
);

export const getAdminInquiryDetails = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const inquiry = await getProductInquiryById(id);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Product inquiry retrieved successfully',
      data: {
        inquiry,
      },
    });
  },
);

export const updateAdminInquiryStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const { status } = req.body as { status: InquiryStatus };
    const inquiry = await setProductInquiryStatus(id, status);

    sendSuccess(res, {
      statusCode: 200,
      message: `Inquiry status updated to ${inquiry.status}`,
      data: {
        inquiry,
      },
    });
  },
);
