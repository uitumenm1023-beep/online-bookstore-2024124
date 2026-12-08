import type {Receipt} from '../types';
import {formatPrice} from './format';
import {OrderEventStatus} from './OrderEventStatus';

export function OrderReceipt({receipt, title, requestKey}: {receipt: Receipt; title: string; requestKey?: string}) {
  return <div className="receipt" role="status" aria-label="Order receipt">
    <h4>Order receipt</h4>
    <dl>
      <dt>Order ID</dt><dd>{receipt.orderId}</dd>
      <dt>Book</dt><dd>{title} (ID {receipt.bookId})</dd>
      <dt>Quantity</dt><dd>{receipt.qty}</dd>
      <dt>Unit price</dt><dd>{formatPrice(receipt.unitPriceCents)}</dd>
      <dt>Total</dt><dd><strong>{formatPrice(receipt.totalCents)}</strong></dd>
    </dl>
    {requestKey && <OrderEventStatus orderId={receipt.orderId} requestKey={requestKey} />}
  </div>;
}
