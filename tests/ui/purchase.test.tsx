import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import App from '../../client/App';

// UI tests with fixture responses (AC-UI-04, AC-UI-05). Real purchases are tested in tests/integration.
const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status});
const err = (status: number, code: string, message: string) => new Response(JSON.stringify({error: {code, message}}), {status});

function setup(orderResponses: (() => Response | Promise<Response>)[], startStock = 5) {
  let stock = startStock;
  const book = () => ({id: 5, title: 'React in Practice', author: 'Nora Sample', priceCents: 2700, stock, categoryId: 2});
  const orderBodies: {requestKey: string; qty: number; customerId: number}[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === '/api/health') return ok({status: 'ok', d1: 1});
    if (url === '/api/categories') return ok({categories: [{id: 2, name: 'Programming'}]});
    if (url === '/api/books') return ok({books: [book()]});
    if (url === '/api/books/5') return ok(book());
    if (url === '/api/orders' && init?.method === 'POST') {
      const body = JSON.parse(String(init.body));
      orderBodies.push(body);
      const next = orderResponses.shift()!;
      const res = await next();
      if (res.status === 201) stock -= body.qty;
      if (res.status === 409) stock = 0;
      return res;
    }
    return err(404, 'NOT_FOUND', 'x');
  });
  vi.stubGlobal('fetch', fetchMock);
  return {fetchMock, orderBodies};
}
afterEach(() => vi.unstubAllGlobals());

async function openBook() {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', {name: 'React in Practice'}));
  return screen.findByRole('region', {name: 'Book details'});
}
const receipt = {orderId: 7, bookId: 5, qty: 2, unitPriceCents: 2700, totalCents: 5400};

it('AC-UI-04: a purchase shows the receipt and the refreshed stock from the API', async () => {
  const {fetchMock, orderBodies} = setup([() => ok(receipt, 201)]);
  const detail = await openBook();
  expect(await within(detail).findByText('5 in stock')).toBeInTheDocument();
  fireEvent.change(within(detail).getByLabelText('Quantity'), {target: {value: '2'}});
  fireEvent.click(within(detail).getByRole('button', {name: 'Buy'}));
  const r = await screen.findByRole('status', {name: 'Order receipt'});
  expect(r).toHaveTextContent('7');
  expect(r).toHaveTextContent('$54.00');
  expect(await within(detail).findByText('3 in stock')).toBeInTheDocument(); // refetched, not subtracted in the browser
  expect(orderBodies[0]).toMatchObject({customerId: 1, bookId: 5, qty: 2, requestKey: expect.stringMatching(/^[0-9a-f-]{36}$/)});
  expect(orderBodies[0]).not.toHaveProperty('priceCents'); // the browser never sends a price
  expect(fetchMock.mock.calls.filter(c => c[0] === '/api/books/5').length).toBeGreaterThanOrEqual(2);
});

it('AC-UI-05: sold out is shown and stock is refetched', async () => {
  setup([() => err(409, 'INSUFFICIENT_STOCK', 'This book is sold out.')]);
  const detail = await openBook();
  fireEvent.click(await within(detail).findByRole('button', {name: 'Buy'}));
  expect(await within(detail).findByText(/Not enough stock: This book is sold out\./)).toBeInTheDocument();
  expect(await within(detail).findByText('Sold out', {selector: 'dd'})).toBeInTheDocument();
  expect(within(detail).getByRole('button', {name: 'Sold out'})).toBeDisabled();
});

it('AC-UI-05: after an ambiguous failure, Retry resends the SAME request key and payload', async () => {
  const {orderBodies} = setup([() => { throw new TypeError('network down'); }, () => ok({...receipt, qty: 1, totalCents: 2700}, 200)]);
  const detail = await openBook();
  fireEvent.click(await within(detail).findByRole('button', {name: 'Buy'}));
  fireEvent.click(await within(detail).findByRole('button', {name: 'Retry same purchase'}));
  expect(await screen.findByRole('status', {name: 'Order receipt'})).toBeInTheDocument();
  expect(orderBodies).toHaveLength(2);
  expect(orderBodies[1]).toEqual(orderBodies[0]);
});

it('AC-UI-05: a new purchase after success uses a NEW request key', async () => {
  const {orderBodies} = setup([() => ok({...receipt, qty: 1, totalCents: 2700}, 201), () => ok({...receipt, orderId: 8, qty: 1, totalCents: 2700}, 201)]);
  const detail = await openBook();
  fireEvent.click(await within(detail).findByRole('button', {name: 'Buy'}));
  await screen.findByRole('status', {name: 'Order receipt'});
  fireEvent.click(within(detail).getByRole('button', {name: 'Buy'}));
  await vi.waitFor(() => expect(orderBodies).toHaveLength(2));
  expect(orderBodies[1].requestKey).not.toBe(orderBodies[0].requestKey);
});

it('AC-UI-05: IDEMPOTENCY_CONFLICT is shown differently from sold out, and a new key is used next', async () => {
  const {orderBodies} = setup([() => err(409, 'IDEMPOTENCY_CONFLICT', 'x'), () => ok({...receipt, qty: 1, totalCents: 2700}, 201)]);
  const detail = await openBook();
  fireEvent.click(await within(detail).findByRole('button', {name: 'Buy'}));
  expect(await within(detail).findByText(/request key belongs to a different purchase/)).toBeInTheDocument();
  expect(within(detail).queryByText(/Not enough stock/)).not.toBeInTheDocument();
  fireEvent.click(within(detail).getByRole('button', {name: 'Buy'}));
  await vi.waitFor(() => expect(orderBodies).toHaveLength(2));
  expect(orderBodies[1].requestKey).not.toBe(orderBodies[0].requestKey);
});

it('shows that purchases are disabled when the Worker returns WRITES_DISABLED', async () => {
  setup([() => err(403, 'WRITES_DISABLED', 'x')]);
  const detail = await openBook();
  fireEvent.click(await within(detail).findByRole('button', {name: 'Buy'}));
  expect(await within(detail).findByText('Purchases are disabled on this deployment.')).toBeInTheDocument();
});
