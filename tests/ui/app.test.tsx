import {render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import App from '../../client/App';
it('renders the shell and reports the health API result', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({status:'ok', d1:1})));
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  expect(screen.getByRole('heading', {name:'Online Bookstore'})).toBeInTheDocument();
  expect(await screen.findByText('Worker and D1 connected (SELECT 1).')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.objectContaining({signal: expect.any(AbortSignal)}));
});
it('shows an error instead of inventing a successful connection', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Worker or D1 unavailable');
});
