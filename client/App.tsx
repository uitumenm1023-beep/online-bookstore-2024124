import {useCallback, useEffect, useState} from 'react';
import {ApiError, getBook, getBooks, getCategories, getHealth, searchBooks, type SearchEngine} from './api';
import type {Book, Category} from './types';
import {StatusMessage} from './components/StatusMessage';
import {BookCatalog} from './components/BookCatalog';
import {KeywordSearch} from './components/KeywordSearch';
import {BookDetail} from './components/BookDetail';
import {SemanticSearch} from './components/SemanticSearch';
import {RecommendationPanel} from './components/RecommendationPanel';
import {TextbookPanel} from './components/TextbookPanel';

type LoadState = 'loading' | 'ok' | 'error';

export default function App() {
  const [health, setHealth] = useState<LoadState>('loading');
  const [attempt, setAttempt] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [listState, setListState] = useState<LoadState>('loading');
  const [query, setQuery] = useState<string | null>(null); // null = full catalog
  const [engine, setEngine] = useState<SearchEngine>('like');
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Book | null>(null);
  const [detailState, setDetailState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');

  useEffect(() => {
    const controller = new AbortController();
    setHealth('loading');
    getHealth(controller.signal).then(() => { if (!controller.signal.aborted) setHealth('ok'); })
      .catch(() => { if (!controller.signal.aborted) setHealth('error'); });
    return () => controller.abort();
  }, [attempt]);

  const loadCatalog = useCallback((signal?: AbortSignal) => {
    setListState('loading');
    Promise.all([getCategories(signal), getBooks(signal)]).then(([c, b]) => {
      if (signal?.aborted) return;
      setCategories(c.categories); setBooks(b.books); setQuery(null); setListState('ok');
    }).catch(() => { if (!signal?.aborted) setListState('error'); });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadCatalog(controller.signal);
    return () => controller.abort();
  }, [loadCatalog, attempt]);

  const runSearch = async (q: string, eng: SearchEngine = engine) => {
    setSearchError(null);
    setSearchBusy(true);
    try {
      const result = await searchBooks(q, undefined, eng);
      setBooks(result.books); setQuery(q); setEngine(eng); setListState('ok');
    } catch (e) {
      setSearchError(e instanceof ApiError && e.code === 'INVALID_INPUT'
        ? `Invalid search: ${e.message}` : 'Search failed. Please try again.');
    } finally {
      setSearchBusy(false);
    }
  };

  const selectBook = async (id: number) => {
    setDetailState('loading');
    try { setDetail(await getBook(id)); setDetailState('ok'); }
    catch { setDetail(null); setDetailState('error'); }
  };
  // Semantic, RAG and textbook cards open the same D1-backed detail (and purchase form).
  const openFromPanel = async (id: number) => {
    await selectBook(id);
    document.getElementById('detail-title')?.scrollIntoView?.({behavior: 'smooth', block: 'start'});
  };

  // After a purchase or a stock conflict: refetch stock from D1, never subtract it in the browser.
  const refreshAfterPurchase = async () => {
    if (detail) { try { setDetail(await getBook(detail.id)); } catch { /* keep current detail */ } }
    if (query === null) loadCatalog(); else void runSearch(query, engine);
  };

  const categoryName = (id?: number) => categories.find(c => c.id === id)?.name;

  return <>
    <header><div className="container">
      <p className="eyebrow">Database Theory &amp; Application · 2026</p>
      <h1>Online Bookstore</h1>
      <p>Catalog, search, purchases, semantic search, AI recommendations and course textbooks · data served from Cloudflare D1</p>
    </div></header>
    <main className="container">
      <section aria-labelledby="health">
        <h2 id="health">Environment check</h2>
        <StatusMessage error={health === 'error'}>{health === 'loading' ? 'Checking Worker and D1…' : health === 'ok' ? 'Worker and D1 connected (SELECT 1).' : 'Worker or D1 unavailable. Check the local terminal and retry.'}</StatusMessage>
        <button disabled={health === 'loading'} onClick={() => setAttempt(n => n + 1)}>Check again</button>
      </section>

      <section aria-label="Search">
        <KeywordSearch busy={searchBusy} onSearch={runSearch} onClear={() => { setSearchError(null); loadCatalog(); }} />
        {searchError && <StatusMessage error>{searchError}</StatusMessage>}
      </section>

      <div className="catalog-layout">
        <BookCatalog
          title={query === null ? `All books (${books.length})` : `Results for “${query}”${engine === 'fts' ? ' (FTS5)' : ''} (${books.length})`}
          books={books} categories={categories} state={listState}
          emptyText={query === null ? 'No books in the database yet.' : `No books match “${query}”.`}
          selectedId={detail?.id} onSelect={selectBook} />
        <BookDetail book={detail} categoryName={categoryName(detail?.categoryId)} state={detailState}
          onClose={() => { setDetail(null); setDetailState('idle'); }} onPurchased={refreshAfterPurchase} />
      </div>

      <div className="modules">
        <SemanticSearch onSelect={openFromPanel} />
        <RecommendationPanel onSelect={openFromPanel} />
      </div>
      <TextbookPanel onSelect={openFromPanel} />
    </main>
    <footer className="container">Synthetic data only · Simulated purchases · D1 is the source of truth</footer>
  </>;
}
