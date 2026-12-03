import type {Receipt} from '../types';
import {formatPrice} from './format';

export function OrderReceipt({receipt, title}: {receipt: Receipt; title: string}) {
  return <div className="receipt" role="status" aria-label="Order receipt">
    <h4>Order receipt</h4>
    <dl>
      <dt>Order ID</dt><dd>{receipt.orderId}</dd>
      <dt>Book</dt><dd>{title} (ID {receipt.bookId})</dd>
      <dt>Quantity</dt><dd>{receipt.qty}</dd>
      <dt>Unit price</dt><dd>{formatPrice(receipt.unitPriceCents)}</dd>
      <dt>Total</dt><dd><strong>{formatPrice(receipt.totalCents)}</strong></dd>
    </dl>
  </div>;
}
