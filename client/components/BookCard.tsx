import type {Book} from '../types';
import {formatPrice, stockLabel} from './format';

export function BookCard({book, categoryName, selected, onSelect}: {
  book: Book; categoryName?: string; selected?: boolean; onSelect: (id: number) => void;
}) {
  return <li className={selected ? 'book-card selected' : 'book-card'} data-book-id={book.id}>
    <button type="button" className="link" onClick={() => onSelect(book.id)} aria-pressed={selected}>
      {book.title}
    </button>
    <span className="muted">{book.author}{categoryName ? ` · ${categoryName}` : ''}</span>
    <span className="book-meta">
      <strong>{formatPrice(book.priceCents)}</strong>
      <span className={book.stock === 0 ? 'stock out' : 'stock'}>{stockLabel(book.stock)}</span>
    </span>
  </li>;
}
