import {render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import App from '../../client/App';
it('renders the shell and reports the health API result', async () => {
  // A fresh Response per call: a body can be read only once, and the app now makes several requests on load.
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({status:'ok', d1:1})));
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  expect(screen.getByRole('heading', {name:'Online Bookstore'})).toBeInTheDocument();
  expect(await screen.findByText('Worker and D1 connected (SELECT 1).')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.objectContaining({signal: expect.any(AbortSignal)}));
});
it('shows an error instead of inventing a successful connection', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  render(<App />);
  // Lab 1: the catalog also shows its own alert when offline, so pick the health alert by text.
  expect(await screen.findByText(/Worker or D1 unavailable/)).toHaveAttribute('role', 'alert');
  expect(screen.queryByText(/Worker and D1 connected/)).not.toBeInTheDocument();
});
