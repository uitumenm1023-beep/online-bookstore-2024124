import {useState, type FormEvent} from 'react';
import type {SearchEngine} from '../api';

// Submit-locked search form: the input is disabled while a request is pending,
// so an older response can never replace a newer query.
export function KeywordSearch({busy, onSearch, onClear}: {
  busy: boolean; onSearch: (q: string, engine: SearchEngine) => void; onClear: () => void;
}) {
  const [q, setQ] = useState('');
  const [engine, setEngine] = useState<SearchEngine>('like');
  const submit = (e: FormEvent) => { e.preventDefault(); onSearch(q, engine); };
  return <form className="search" role="search" onSubmit={submit}>
    <label htmlFor="q">Search by title or author</label>
    <div className="search-row">
      <input id="q" name="q" type="search" value={q} maxLength={100} disabled={busy}
        onChange={e => setQ(e.target.value)} placeholder="e.g. database" />
      <button type="submit" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
      <button type="button" className="secondary" disabled={busy}
        onClick={() => { setQ(''); onClear(); }}>Show all</button>
    </div>
    <label className="engine" htmlFor="engine">Search engine</label>
    <select id="engine" value={engine} disabled={busy} onChange={e => setEngine(e.target.value as SearchEngine)}>
      <option value="like">Keyword substring (SQL LIKE)</option>
      <option value="fts">Full-text words and prefixes (FTS5)</option>
    </select>
  </form>;
}
