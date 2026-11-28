import {useEffect, useState} from 'react';
import {getHealth} from './api';
import {StatusMessage} from './components/StatusMessage';
const modules = [
  ['Catalog & keyword search', 'Lab 1', 'Build the relational schema, SQL APIs and catalog components.'],
  ['Purchase & receipt', 'Lab 2', 'Implement atomic purchases, stock integrity and idempotency.'],
  ['Semantic search & recommendations', 'Lab 3', 'Add Queue processing, Vectorize and grounded RAG.'],
  ['Individual extension', 'Lab 3', 'Add a meaningful relationship, migration, API and UI.'],
];
export default function App() {
  const [health, setHealth] = useState<'loading' | 'ok' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setHealth('loading');
    getHealth(controller.signal).then(() => { if (!controller.signal.aborted) setHealth('ok'); })
      .catch(() => { if (!controller.signal.aborted) setHealth('error'); });
    return () => controller.abort();
  }, [attempt]);
  return <>
    <header><div className="container"><p className="eyebrow">Database Theory &amp; Application · 2026</p><h1>Online Bookstore</h1><p>Full-stack capstone / Lab 0 starter</p></div></header>
    <main className="container">
      <section aria-labelledby="health"><h2 id="health">Environment check</h2>
        <StatusMessage error={health === 'error'}>{health === 'loading' ? 'Checking Worker and D1…' : health === 'ok' ? 'Worker and D1 connected (SELECT 1).' : 'Worker or D1 unavailable. Check the local terminal and retry.'}</StatusMessage>
        <button disabled={health === 'loading'} onClick={() => setAttempt(n => n + 1)}>Check again</button>
      </section>
      <h2>Build your bookstore</h2><p>These features are not implemented yet. No sample books are displayed as database results.</p>
      <div className="modules">{modules.map(([name, lab, desc]) => <section key={name}><p className="eyebrow">{lab} · Not implemented</p><h3>{name}</h3><p>{desc}</p></section>)}</div>
    </main><footer className="container">Synthetic data only · Simulated purchases · D1 is the source of truth</footer>
  </>;
}
