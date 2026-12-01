import type {Book, Category} from '../types';
import {BookCard} from './BookCard';
import {StatusMessage} from './StatusMessage';

export function BookCatalog({title, books, categories, state, emptyText, selectedId, onSelect}: {
  title: string; books: Book[]; categories: Category[]; state: 'loading' | 'ok' | 'error';
  emptyText: string; selectedId?: number; onSelect: (id: number) => void;
}) {
  const names = new Map(categories.map(c => [c.id, c.name]));
  return <section aria-labelledby="catalog-title">
    <h2 id="catalog-title">{title}</h2>
    {state === 'loading' && <StatusMessage>Loading books from D1…</StatusMessage>}
    {state === 'error' && <StatusMessage error>Could not load books. Check that the Worker is running and try again.</StatusMessage>}
    {state === 'ok' && books.length === 0 && <StatusMessage>{emptyText}</StatusMessage>}
    {state === 'ok' && books.length > 0 && <ul className="book-list" aria-label={title}>
      {books.map(b => <BookCard key={b.id} book={b}
        categoryName={b.categoryId ? names.get(b.categoryId) : undefined}
        selected={b.id === selectedId} onSelect={onSelect} />)}
    </ul>}
  </section>;
}
