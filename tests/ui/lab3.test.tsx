import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import App from '../../client/App';
import {OrderEventStatus} from '../../client/components/OrderEventStatus';

// AC-UI-06 / AC-UI-07 / extension UI with fixture API responses. Real behaviour is in tests/integration.
const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status});
const err = (status: number, code: string) => new Response(JSON.stringify({error: {code, message: 'x'}}), {status});
const book = (id: number, extra = {}) => ({id, title: `Book ${id}`, author: 'A', priceCents: 1000 + id, stock: id === 3 ? 0 : 4, categoryId: 1, ...extra});

function mockApi(routes: Record<string, () => Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const key = `${init?.method ?? 'GET'} ${url}`;
    if (routes[key]) return routes[key]();
    if (url === '/api/health') return ok({status: 'ok', d1: 1});
    if (url === '/api/categories') return ok({categories: [{id: 1, name: 'Databases'}]});
    if (url === '/api/books') return ok({books: [book(1)]});
    if (url === '/api/courses') return ok({courses: [{id: 1, code: 'CS204', name: 'Database Systems', bookCount: 3, requiredCount: 2}, {id: 5, code: 'CS999', name: 'Empty', bookCount: 0, requiredCount: 0}]});
    const one = /^\/api\/books\/(\d+)$/.exec(url);
    if (one) return ok(book(Number(one[1])));
    return err(404, 'NOT_FOUND');
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('AC-UI-06: semantic search renders ranked API results with scores and opens the D1 detail', async () => {
  const f = mockApi({'GET /api/books/semantic?q=learn%20databases': () => ok({books: [{...book(9), score: 0.731}, {...book(1), score: 0.6}]})});
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Describe what you want to learn'), {target: {value: 'learn databases'}});
  fireEvent.click(screen.getByRole('button', {name: 'Search by meaning'}));
  const list = await screen.findByRole('list', {name: 'Semantic results'});
  expect(within(list).getAllByRole('listitem').map(li => li.getAttribute('data-book-id'))).toEqual(['9', '1']);
  expect(within(list).getByText(/similarity 0.731/)).toBeInTheDocument();
  fireEvent.click(within(list).getByRole('button', {name: 'Book 9'}));
  expect(await screen.findByRole('region', {name: 'Book details'})).toHaveTextContent('Book 9');
  expect(f.mock.calls.some(c => c[0] === '/api/books/9')).toBe(true);
});

it('AC-UI-06: semantic empty state, unavailable dependency and rate limit are shown distinctly', async () => {
  const replies = [() => ok({books: []}), () => err(503, 'DEPENDENCY_UNAVAILABLE'), () => err(429, 'RATE_LIMITED')];
  mockApi({'GET /api/books/semantic?q=x': () => replies.shift()!()});
  render(<App />);
  const input = await screen.findByLabelText('Describe what you want to learn');
  fireEvent.change(input, {target: {value: 'x'}});
  const button = screen.getByRole('button', {name: 'Search by meaning'});
  fireEvent.click(button);
  expect(await screen.findByText(/No book is close enough in meaning/)).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', {name: 'Search by meaning'}));
  expect(await screen.findByText(/Semantic search service is unavailable/)).toHaveAttribute('role', 'alert');
  fireEvent.click(await screen.findByRole('button', {name: 'Search by meaning'}));
  expect(await screen.findByText(/Too many AI requests/)).toHaveAttribute('role', 'alert');
});

it('AC-UI-07: RAG cards show D1 price/stock, label the AI text, and open catalog detail', async () => {
  mockApi({'POST /api/recommendations': () => ok({match: true, answer: 'AI suggestion based only on books found in our catalog.', books: [{...book(3), reason: 'Covers <b>transactions</b>.'}]})});
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Your question'), {target: {value: 'concurrency?'}});
  fireEvent.click(screen.getByRole('button', {name: 'Ask AI'}));
  const list = await screen.findByRole('list', {name: 'Recommended books'});
  expect(list).toHaveTextContent('$10.03');
  expect(list).toHaveTextContent('Sold out');
  expect(list).toHaveTextContent('verified in D1 · ID 3');
  expect(within(list).getByText(/Covers <b>transactions<\/b>\./)).toBeInTheDocument(); // escaped, not HTML
  expect(list.querySelector('b')).toBeNull();
  fireEvent.click(within(list).getByRole('button', {name: 'Book 3'}));
  expect(await screen.findByRole('region', {name: 'Book details'})).toHaveTextContent('Book 3');
});

it('AC-UI-07: no-match answer and unavailable AI service are clearly identified', async () => {
  const replies = [() => ok({match: false, answer: 'No verified book in the catalog matches your question.', books: []}), () => err(503, 'DEPENDENCY_UNAVAILABLE')];
  mockApi({'POST /api/recommendations': () => replies.shift()!()});
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Your question'), {target: {value: 'cooking'}});
  fireEvent.click(screen.getByRole('button', {name: 'Ask AI'}));
  expect(await screen.findByText('No verified book in the catalog matches your question.')).toBeInTheDocument();
  expect(screen.queryByRole('list', {name: 'Recommended books'})).toBeNull();
  fireEvent.click(await screen.findByRole('button', {name: 'Ask AI'}));
  expect(await screen.findByText(/recommendation service \(Workers AI\) is unavailable/)).toHaveAttribute('role', 'alert');
});

it('extension: selecting a course shows its required textbooks; "optional" toggles all=true; empty course', async () => {
  const f = mockApi({
    'GET /api/courses/1/books': () => ok({books: [{...book(1), required: true}, {...book(9), required: true}]}),
    'GET /api/courses/1/books?all=true': () => ok({books: [{...book(1), required: true}, {...book(9), required: true}, {...book(2), required: false}]}),
    'GET /api/courses/5/books': () => ok({books: []}),
  });
  render(<App />);
  const select = await screen.findByLabelText('Course');
  fireEvent.change(select, {target: {value: '1'}});
  let list = await screen.findByRole('list', {name: 'Textbooks for CS204'});
  expect(within(list).getAllByRole('listitem').map(li => li.getAttribute('data-book-id'))).toEqual(['1', '9']);
  expect(screen.getByRole('heading', {name: 'Required textbooks for CS204 (2)'})).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Include optional reading'));
  expect(await screen.findByRole('heading', {name: 'Textbooks for CS204 (3)'})).toBeInTheDocument();
  list = screen.getByRole('list', {name: 'Textbooks for CS204'});
  expect(within(list).getByText(/Optional/)).toBeInTheDocument();
  expect(f).toHaveBeenCalledWith('/api/courses/1/books?all=true', expect.anything());
  fireEvent.click(screen.getByLabelText('Include optional reading'));
  fireEvent.change(select, {target: {value: '5'}});
  expect(await screen.findByText('CS999 has no required textbooks yet.')).toBeInTheDocument();
});

it('AC-UI-06: order status sends the request key in a header and polls until processed', async () => {
  vi.useFakeTimers({shouldAdvanceTime: true});
  const statuses = ['pending', 'published', 'processed'];
  const f = vi.fn(async (_url: string, _init?: RequestInit) => ok({orderId: 7, status: statuses.shift()}));
  vi.stubGlobal('fetch', f);
  render(<OrderEventStatus orderId={7} requestKey="key-abcdefgh" />);
  expect(await screen.findByText(/Pending: the order is saved/)).toBeInTheDocument();
  await vi.advanceTimersByTimeAsync(1600);
  expect(await screen.findByText(/Published: the event is in the Queue/)).toBeInTheDocument();
  await vi.advanceTimersByTimeAsync(1600);
  expect(await screen.findByText(/Processed: the Queue consumer/)).toBeInTheDocument();
  expect(f).toHaveBeenCalledWith('/api/orders/7/status', expect.objectContaining({headers: {'X-Request-Key': 'key-abcdefgh'}}));
  expect(String(f.mock.calls[0][0])).not.toContain('key-abcdefgh');
  await vi.advanceTimersByTimeAsync(5000);
  expect(f).toHaveBeenCalledTimes(3); // stops polling once processed
});

it('AC-UI-06: status unavailable (404) is shown, never a fake "processed"', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => err(404, 'NOT_FOUND')));
  render(<OrderEventStatus orderId={7} requestKey="key-abcdefgh" />);
  expect(await screen.findByText('Status unavailable right now.')).toBeInTheDocument();
  expect(screen.queryByText(/Processed/)).toBeNull();
});
