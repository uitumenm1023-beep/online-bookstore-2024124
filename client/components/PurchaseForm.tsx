import {useEffect, useRef, useState, type FormEvent} from 'react';
import {ApiError, purchase} from '../api';
import type {Book, Receipt} from '../types';
import {formatPrice} from './format';
import {StatusMessage} from './StatusMessage';
import {OrderReceipt} from './OrderReceipt';

const DEMO_CUSTOMERS = [{id: 1, label: 'demo-a'}, {id: 2, label: 'demo-b'}];
const newKey = () => crypto.randomUUID();

type Outcome =
  | {kind: 'none'}
  | {kind: 'success'; receipt: Receipt; requestKey: string}
  | {kind: 'soldOut'; message: string}
  | {kind: 'keyConflict'}
  | {kind: 'disabled'}
  | {kind: 'invalid'; message: string}
  | {kind: 'retryable'}; // ambiguous failure: keep the same key and payload for Retry

/**
 * FR-UI-04/05. One request key per purchase intent: kept for Retry after an ambiguous failure,
 * replaced after success, after IDEMPOTENCY_CONFLICT, or when the customer/quantity changes.
 */
export function PurchaseForm({book, onPurchased}: {book: Book; onPurchased: () => void}) {
  const [customerId, setCustomerId] = useState(1);
  const [qty, setQty] = useState(1);
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({kind: 'none'});
  const key = useRef(newKey());

  // A different book is a different purchase intent.
  useEffect(() => { key.current = newKey(); setOutcome({kind: 'none'}); setQty(1); }, [book.id]);

  const changeIntent = () => { key.current = newKey(); if (outcome.kind === 'retryable') setOutcome({kind: 'none'}); };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    setPending(true);
    try {
      const requestKey = key.current;
      const receipt = await purchase({customerId, bookId: book.id, qty, requestKey});
      setOutcome({kind: 'success', receipt, requestKey}); // the key is kept in memory only, for the status check
      key.current = newKey(); // the next purchase is a new intent
      onPurchased();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'NETWORK';
      if (code === 'INSUFFICIENT_STOCK') { setOutcome({kind: 'soldOut', message: (err as Error).message}); onPurchased(); }
      else if (code === 'IDEMPOTENCY_CONFLICT') { setOutcome({kind: 'keyConflict'}); key.current = newKey(); }
      else if (code === 'WRITES_DISABLED') setOutcome({kind: 'disabled'});
      else if (code === 'INVALID_INPUT' || code === 'BOOK_NOT_FOUND' || code === 'CUSTOMER_NOT_FOUND') {
        setOutcome({kind: 'invalid', message: (err as Error).message});
      } else setOutcome({kind: 'retryable'});
    } finally {
      setPending(false);
    }
  };

  const soldOut = book.stock === 0;
  return <div className="purchase">
    <h3>Buy this book</h3>
    <form onSubmit={submit}>
      <label htmlFor="customer">Demo customer</label>
      <select id="customer" value={customerId} disabled={pending}
        onChange={e => { setCustomerId(Number(e.target.value)); changeIntent(); }}>
        {DEMO_CUSTOMERS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <label htmlFor="qty">Quantity</label>
      <input id="qty" type="number" min={1} max={10} step={1} value={qty} disabled={pending}
        onChange={e => { setQty(Math.max(1, Math.min(10, Math.trunc(Number(e.target.value) || 1)))); changeIntent(); }} />
      <p className="muted">Total: {formatPrice(book.priceCents * qty)} (final price is set by the server)</p>
      {outcome.kind === 'retryable'
        ? <button type="button" disabled={pending} onClick={() => submit()}>{pending ? 'Retrying…' : 'Retry same purchase'}</button>
        : <button type="submit" disabled={pending || soldOut}>{pending ? 'Buying…' : soldOut ? 'Sold out' : 'Buy'}</button>}
    </form>
    {outcome.kind === 'success' && <OrderReceipt receipt={outcome.receipt} title={book.title} requestKey={outcome.requestKey} />}
    {outcome.kind === 'soldOut' && <StatusMessage error>Not enough stock: {outcome.message} Stock was refreshed.</StatusMessage>}
    {outcome.kind === 'keyConflict' && <StatusMessage error>That request key belongs to a different purchase. Press Buy to start a new purchase.</StatusMessage>}
    {outcome.kind === 'disabled' && <StatusMessage error>Purchases are disabled on this deployment.</StatusMessage>}
    {outcome.kind === 'invalid' && <StatusMessage error>{outcome.message}</StatusMessage>}
    {outcome.kind === 'retryable' && <StatusMessage error>The result is unknown (network or server error). Retry sends the same request key, so you cannot be charged twice.</StatusMessage>}
  </div>;
}
