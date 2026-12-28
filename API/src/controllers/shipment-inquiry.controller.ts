import { Request, Response } from 'express';
import { ShipmentInquiryStatus } from '../models/shipment-inquiry.model.js';
import {
  CreateShipmentInquiryInput,
  createShipmentInquiry,
  getShipmentInquiryById,
  ListShipmentInquiriesQuery,
  listShipmentInquiries,
  setShipmentInquiryStatus,
  updateShipmentInquiry,
} from '../services/shipment-inquiry.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

export const submitPublicShipmentInquiry = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const payload = req.body as CreateShipmentInquiryInput;
    const receipt = await createShipmentInquiry(payload);

    sendSuccess(res, {
      statusCode: 201,
      message: 'Your shipment requirement inquiry has been submitted successfully',
      data: {
        inquiry: receipt,
      },
    });
  },
);

export const listAdminShipmentInquiries = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const validatedQuery = (res.locals['validated']?.['query'] ?? {}) as ListShipmentInquiriesQuery;
    const result = await listShipmentInquiries(validatedQuery);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Shipment inquiries retrieved successfully',
      data: {
        inquiries: result.items,
      },
      meta: result.meta,
    });
  },
);

export const getAdminShipmentInquiryDetails = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const inquiry = await getShipmentInquiryById(id);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Shipment inquiry retrieved successfully',
      data: {
        inquiry,
      },
    });
  },
);

export const patchAdminShipmentInquiry = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const payload = req.body as { status?: ShipmentInquiryStatus; internalRemarks?: string };
    const inquiry = await updateShipmentInquiry(id, payload);

    sendSuccess(res, {
      statusCode: 200,
      message: 'Shipment inquiry updated successfully',
      data: {
        inquiry,
      },
    });
  },
);

export const patchAdminShipmentInquiryStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validated']['params'] as { id: string };
    const { status } = req.body as { status: ShipmentInquiryStatus };
    const inquiry = await setShipmentInquiryStatus(id, status);

    sendSuccess(res, {
      statusCode: 200,
      message: `Shipment inquiry status updated to ${inquiry.status}`,
      data: {
        inquiry,
      },
    });
  },
);
