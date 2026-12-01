import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import App from '../../client/App';

// UI tests use fixture responses; real D1 data is checked by the integration tests.
const categories = [{id: 1, name: 'Databases'}];
const books = [
  {id: 1, title: 'Database Fundamentals', author: 'Alex Example', priceCents: 2500, stock: 5, categoryId: 1, description: 'Relational models'},
  {id: 3, title: 'Transactions and Data Integrity', author: 'Sam Demo', priceCents: 2900, stock: 0, categoryId: 1},
];
const ok = (body: unknown) => new Response(JSON.stringify(body), {status: 200});
const err = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({error: {code, message}}), {status});

function mockApi(search?: (q: string) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === '/api/health') return ok({status: 'ok', d1: 1});
    if (url === '/api/categories') return ok({categories});
    if (url === '/api/books') return ok({books});
    if (url.startsWith('/api/books/search')) return search!(new URL(url, 'http://x').searchParams.get('q') ?? '');
    const m = /^\/api\/books\/(\d+)$/.exec(url);
    if (m) return ok(books.find(b => b.id === Number(m[1])));
    return err(404, 'NOT_FOUND', 'x');
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
afterEach(() => vi.unstubAllGlobals());

it('AC-UI-01: loads the catalog through the API and shows price and stock', async () => {
  const fetchMock = mockApi();
  render(<App />);
  expect(screen.getByText('Loading books from D1…')).toBeInTheDocument();
  const list = await screen.findByRole('list', {name: 'All books (2)'});
  expect(within(list).getByRole('button', {name: 'Database Fundamentals'})).toBeInTheDocument();
  expect(within(list).getByText('$25.00')).toBeInTheDocument();
  expect(within(list).getByText('Sold out')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith('/api/books', expect.anything());
});

it('AC-UI-02: search submits the query to the Worker and shows its results', async () => {
  const fetchMock = mockApi(() => ok({books: [books[0]]}));
  render(<App />);
  await screen.findByRole('list', {name: 'All books (2)'});
  fireEvent.change(screen.getByLabelText('Search by title or author'), {target: {value: 'database'}});
  fireEvent.click(screen.getByRole('button', {name: 'Search'}));
  expect(await screen.findByRole('heading', {name: 'Results for “database” (1)'})).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith('/api/books/search?q=database', expect.anything());
});

it('AC-UI-03: shows an empty state when nothing matches', async () => {
  mockApi(() => ok({books: []}));
  render(<App />);
  await screen.findByRole('list', {name: 'All books (2)'});
  fireEvent.change(screen.getByLabelText('Search by title or author'), {target: {value: 'zzzz'}});
  fireEvent.click(screen.getByRole('button', {name: 'Search'}));
  expect(await screen.findByText('No books match “zzzz”.')).toBeInTheDocument();
});

it('AC-UI-03: shows the API validation error for an invalid search', async () => {
  mockApi(() => err(400, 'INVALID_INPUT', 'Search query must not be empty.'));
  render(<App />);
  await screen.findByRole('list', {name: 'All books (2)'});
  fireEvent.click(screen.getByRole('button', {name: 'Search'}));
  expect(await screen.findByText('Invalid search: Search query must not be empty.')).toBeInTheDocument();
});

it('AC-UI-03: shows book details from the detail API', async () => {
  const fetchMock = mockApi();
  render(<App />);
  fireEvent.click(await screen.findByRole('button', {name: 'Database Fundamentals'}));
  const detail = await screen.findByRole('region', {name: 'Book details'});
  expect(await within(detail).findByText('Relational models')).toBeInTheDocument();
  expect(within(detail).getByText('5 in stock')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith('/api/books/1', expect.anything());
});

it('AC-UI-03: shows an error state when the catalog API fails', async () => {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) =>
    String(input) === '/api/health' ? ok({status: 'ok', d1: 1}) : err(500, 'INTERNAL_ERROR', 'x')));
  render(<App />);
  expect(await screen.findByText(/Could not load books/)).toBeInTheDocument();
});
