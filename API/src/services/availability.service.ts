import { Types } from 'mongoose';
import { InventoryBatch } from '../models/inventory-batch.model.js';

export type PublicAvailabilityStatus =
  | 'available'
  | 'available_on_request'
  | 'currently_unavailable';

export function calculateAvailabilityStatus(
  hasAvailableActiveBatch: boolean,
  availableOnRequest: boolean,
): PublicAvailabilityStatus {
  if (hasAvailableActiveBatch) {
    return 'available';
  }
  if (availableOnRequest) {
    return 'available_on_request';
  }
  return 'currently_unavailable';
}

export async function getActiveAvailabilityMap(
  productIds: readonly string[],
): Promise<Map<string, boolean>> {
  const result = new Map<string, boolean>();
  if (productIds.length === 0) {
    return result;
  }

  const objectIds = productIds
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));

  if (objectIds.length === 0) {
    return result;
  }

  const rows = await InventoryBatch.aggregate<{ _id: Types.ObjectId }>([
    {
      $match: {
        productId: { $in: objectIds },
        isActive: true,
        $or: [{ availablePcs: { $gt: 0 } }, { availableCarats: { $gt: 0 } }],
      },
    },
    {
      $group: {
        _id: '$productId',
      },
    },
  ]).exec();

  for (const row of rows) {
    result.set(String(row._id), true);
  }

  return result;
}
