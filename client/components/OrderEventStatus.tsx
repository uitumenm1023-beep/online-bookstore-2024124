import {useCallback, useEffect, useRef, useState} from 'react';
import {getOrderStatus} from '../api';
import type {OrderStatus} from '../types';

const LABEL: Record<OrderStatus, string> = {
  pending: 'Pending: the order is saved; its event is waiting to be sent to the Queue.',
  published: 'Published: the event is in the Queue, waiting for the consumer.',
  processed: 'Processed: the Queue consumer recorded this order in the sales report (verified in D1).',
};
const MAX_POLLS = 6;

/** AC-UI-06: order processing status from GET /api/orders/:id/status. Bounded polling + manual refresh. */
export function OrderEventStatus({orderId, requestKey}: {orderId: number; requestKey: string}) {
  const [status, setStatus] = useState<OrderStatus | 'loading' | 'unavailable'>('loading');
  const polls = useRef(0);

  const check = useCallback(async () => {
    try { setStatus(await getOrderStatus(orderId, requestKey)); }
    catch { setStatus('unavailable'); }
  }, [orderId, requestKey]);

  useEffect(() => { polls.current = 0; void check(); }, [check]);
  useEffect(() => {
    if (status === 'processed' || status === 'unavailable' || status === 'loading' || polls.current >= MAX_POLLS) return;
    const t = setTimeout(() => { polls.current++; void check(); }, 1500);
    return () => clearTimeout(t);
  }, [status, check]);

  return <div className="event-status">
    <p role="status" aria-label="Order processing status">
      <strong>Processing: </strong>
      {status === 'loading' ? 'Checking…' : status === 'unavailable' ? 'Status unavailable right now.' : LABEL[status]}
    </p>
    {status !== 'processed' && <button type="button" className="secondary" onClick={() => void check()}>Refresh status</button>}
  </div>;
}
