import {useState, type FormEvent} from 'react';

// Submit-locked search form: the input is disabled while a request is pending,
// so an older response can never replace a newer query.
export function KeywordSearch({busy, onSearch, onClear}: {
  busy: boolean; onSearch: (q: string) => void; onClear: () => void;
}) {
  const [q, setQ] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); onSearch(q); };
  return <form className="search" role="search" onSubmit={submit}>
    <label htmlFor="q">Search by title or author</label>
    <div className="search-row">
      <input id="q" name="q" type="search" value={q} maxLength={100} disabled={busy}
        onChange={e => setQ(e.target.value)} placeholder="e.g. database" />
      <button type="submit" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
      <button type="button" className="secondary" disabled={busy}
        onClick={() => { setQ(''); onClear(); }}>Show all</button>
    </div>
  </form>;
}
