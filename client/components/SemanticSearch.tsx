import {useState, type FormEvent} from 'react';
import {ApiError, semanticSearch} from '../api';
import type {RankedBook} from '../types';
import {formatPrice, stockLabel} from './format';
import {StatusMessage} from './StatusMessage';

type State = {kind: 'idle'} | {kind: 'loading'} | {kind: 'ok'; q: string; books: RankedBook[]} | {kind: 'error'; message: string};

/** AC-UI-06: meaning-based search. Ranking from Vectorize, every field from D1 (via the API). */
export function SemanticSearch({onSelect}: {onSelect: (id: number) => void}) {
  const [q, setQ] = useState('');
  const [state, setState] = useState<State>({kind: 'idle'});
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState({kind: 'loading'});
    try { setState({kind: 'ok', q, books: (await semanticSearch(q)).books}); }
    catch (err) {
      const code = err instanceof ApiError ? err.code : 'UNKNOWN';
      setState({kind: 'error', message: code === 'RATE_LIMITED' ? 'Too many AI requests. Wait a minute and try again.'
        : code === 'INVALID_INPUT' ? (err as Error).message
        : 'Semantic search service is unavailable (Workers AI / Vectorize). Keyword search still works.'});
    }
  };
  const busy = state.kind === 'loading';
  return <section aria-labelledby="semantic-title">
    <p className="eyebrow">Workers AI + Vectorize · results verified in D1</p>
    <h2 id="semantic-title">Search by meaning</h2>
    <form className="search" onSubmit={submit}>
      <label htmlFor="semantic-q">Describe what you want to learn</label>
      <div className="search-row">
        <input id="semantic-q" type="search" value={q} maxLength={100} disabled={busy} onChange={e => setQ(e.target.value)}
          placeholder="e.g. beginner books for learning databases" />
        <button type="submit" disabled={busy}>{busy ? 'Searching…' : 'Search by meaning'}</button>
      </div>
    </form>
    {state.kind === 'error' && <StatusMessage error>{state.message}</StatusMessage>}
    {state.kind === 'ok' && (state.books.length === 0
      ? <StatusMessage>No book is close enough in meaning to “{state.q}”.</StatusMessage>
      : <ol className="book-list ranked" aria-label="Semantic results">{state.books.map(b => <li key={b.id} className="book-card" data-book-id={b.id}>
          <button type="button" className="link" onClick={() => onSelect(b.id)}>{b.title}</button>
          <span className="muted">{b.author} · similarity {b.score.toFixed(3)}</span>
          <span className="book-meta"><strong>{formatPrice(b.priceCents)}</strong>
            <span className={b.stock === 0 ? 'stock out' : 'stock'}>{stockLabel(b.stock)}</span></span>
        </li>)}</ol>)}
  </section>;
}
