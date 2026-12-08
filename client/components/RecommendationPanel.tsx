import {useState, type FormEvent} from 'react';
import {ApiError, recommend} from '../api';
import type {Recommendation} from '../types';
import {formatPrice, stockLabel} from './format';
import {StatusMessage} from './StatusMessage';

type State = {kind: 'idle'} | {kind: 'loading'} | {kind: 'ok'; result: Recommendation} | {kind: 'error'; message: string};

/**
 * AC-UI-07: grounded recommendations. The AI text is shown as plain text (React escapes it) and
 * labelled as a suggestion; price and stock on each card come from D1, never from the model.
 */
export function RecommendationPanel({onSelect}: {onSelect: (id: number) => void}) {
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<State>({kind: 'idle'});
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState({kind: 'loading'});
    try { setState({kind: 'ok', result: await recommend(question)}); }
    catch (err) {
      const code = err instanceof ApiError ? err.code : 'UNKNOWN';
      setState({kind: 'error', message: code === 'RATE_LIMITED' ? 'Too many AI requests. Wait a minute and try again.'
        : code === 'INVALID_INPUT' ? (err as Error).message
        : 'The recommendation service (Workers AI) is unavailable right now.'});
    }
  };
  const busy = state.kind === 'loading';
  return <section aria-labelledby="rag-title">
    <p className="eyebrow">Grounded RAG · AI suggestion, facts from D1</p>
    <h2 id="rag-title">Ask for a recommendation</h2>
    <form className="search" onSubmit={submit}>
      <label htmlFor="rag-q">Your question</label>
      <div className="search-row">
        <input id="rag-q" type="text" value={question} maxLength={300} disabled={busy} onChange={e => setQuestion(e.target.value)}
          placeholder="e.g. I am new to SQL. What should I read first?" />
        <button type="submit" disabled={busy}>{busy ? 'Thinking…' : 'Ask AI'}</button>
      </div>
    </form>
    {state.kind === 'error' && <StatusMessage error>{state.message}</StatusMessage>}
    {state.kind === 'ok' && <>
      <StatusMessage>{state.result.answer}</StatusMessage>
      {state.result.books.length > 0 && <ul className="book-list" aria-label="Recommended books">{state.result.books.map(b => <li key={b.id} className="book-card" data-book-id={b.id}>
        <button type="button" className="link" onClick={() => onSelect(b.id)}>{b.title}</button>
        <span className="muted">{b.author}</span>
        {b.reason && <span><em>AI says:</em> {b.reason}</span>}
        <span className="book-meta"><strong>{formatPrice(b.priceCents)}</strong>
          <span className={b.stock === 0 ? 'stock out' : 'stock'}>{stockLabel(b.stock)}</span>
          <span className="muted">verified in D1 · ID {b.id}</span></span>
      </li>)}</ul>}
    </>}
  </section>;
}
