import type {Book} from '../types';
import {formatPrice, stockLabel} from './format';
import {StatusMessage} from './StatusMessage';
import {PurchaseForm} from './PurchaseForm';

export function BookDetail({book, categoryName, state, onClose, onPurchased}: {
  book: Book | null; categoryName?: string; state: 'idle' | 'loading' | 'ok' | 'error'; onClose: () => void;
  onPurchased: () => void;
}) {
  if (state === 'idle') return null;
  return <section aria-labelledby="detail-title" className="detail">
    <h2 id="detail-title">Book details</h2>
    {state === 'loading' && <StatusMessage>Loading book…</StatusMessage>}
    {state === 'error' && <StatusMessage error>Could not load this book.</StatusMessage>}
    {state === 'ok' && book && <dl>
      <dt>Title</dt><dd>{book.title}</dd>
      <dt>Author</dt><dd>{book.author}</dd>
      {categoryName && <><dt>Category</dt><dd>{categoryName}</dd></>}
      {book.description && <><dt>Description</dt><dd>{book.description}</dd></>}
      <dt>Price</dt><dd>{formatPrice(book.priceCents)}</dd>
      <dt>Stock</dt><dd>{stockLabel(book.stock)}</dd>
      <dt>Book ID</dt><dd>{book.id}</dd>
    </dl>}
    {book && state !== 'error' && <PurchaseForm book={book} onPurchased={onPurchased} />}
    <button type="button" className="secondary" onClick={onClose}>Close</button>
  </section>;
}
