// Indexing Worker (run only by scripts/vectorize/index-books.mjs through `wrangler dev`).
// It never reads D1 itself: the script passes the books it read from the target's OWN D1
// (local for the -dev index, remote for the -demo index), so each index matches its database.
import {EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, bookText} from '../../src/services/ai';

type Book = {id: number; title: string; author: string; description: string | null};
type IEnv = {AI: Ai; VECTORIZE: VectorizeIndex};

export default {
  async fetch(request: Request, env: IEnv): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/upsert') {
      const {books, deleteIds} = await request.json() as {books: Book[]; deleteIds?: number[]};
      let upserted = 0;
      for (let i = 0; i < books.length; i += 20) {
        const chunk = books.slice(i, i + 20);
        const out = await env.AI.run(EMBEDDING_MODEL as keyof AiModels, {text: chunk.map(bookText)} as never) as {data: number[][]};
        if (out.data.some(v => v.length !== EMBEDDING_DIMENSIONS)) return Response.json({error: 'dimension mismatch'}, {status: 500});
        // Vector ID = String(books.id). No price/stock in metadata: Vectorize is never inventory.
        await env.VECTORIZE.upsert(chunk.map((b, j) => ({id: String(b.id), values: out.data[j]})));
        upserted += chunk.length;
      }
      if (deleteIds?.length) await env.VECTORIZE.deleteByIds(deleteIds.map(String));
      return Response.json({upserted, deleted: deleteIds?.length ?? 0, dimensions: EMBEDDING_DIMENSIONS});
    }
    if (url.pathname === '/visible') { // inserts are eventually consistent: the script polls this
      const ids = (url.searchParams.get('ids') ?? '').split(',').filter(Boolean);
      const found = await env.VECTORIZE.getByIds(ids);
      return Response.json({requested: ids.length, visible: found.length});
    }
    if (url.pathname === '/probe') { // threshold calibration: raw scores for a sample query
      const q = url.searchParams.get('q') ?? '';
      const out = await env.AI.run(EMBEDDING_MODEL as keyof AiModels, {text: [q]} as never) as {data: number[][]};
      const r = await env.VECTORIZE.query(out.data[0], {topK: 12});
      return Response.json({q, matches: r.matches.map(m => ({id: m.id, score: Math.round(m.score * 1000) / 1000}))});
    }
    return new Response('not found', {status: 404});
  },
};
