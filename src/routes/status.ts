// GET /api/orders/:id/status (spec 003, FR-EVT-05 / AC-EVT-05).
// Order IDs are sequential, so the ID alone never grants access: the caller must send the purchase's
// request key in X-Request-Key. Missing key, wrong key and missing order all return the SAME 404.
import {apiError} from '../http';
import {json, type Db} from '../db';

const REQUEST_KEY = /^[A-Za-z0-9_-]{8,64}$/;
export type OrderStatus = 'pending' | 'published' | 'processed';

export async function orderStatus(db: Db, orderId: number, requestKey: string | null): Promise<Response> {
  const notFound = () => apiError(404, 'NOT_FOUND', 'Order not found.');
  if (!requestKey || !REQUEST_KEY.test(requestKey)) return notFound();
  const row = await db.prepare(
    `SELECT e.published_at IS NOT NULL AS published, e.processed_at IS NOT NULL AS processed
     FROM orders o JOIN order_events e ON e.order_id = o.id AND e.event_type = 'order.created'
     WHERE o.id = ? AND o.request_key = ?`,
  ).bind(orderId, requestKey).first<{published: number; processed: number}>();
  if (!row) return notFound();
  const status: OrderStatus = row.processed ? 'processed' : row.published ? 'published' : 'pending';
  return json({orderId, status});
}
