// Workers AI + Vectorize behind one small interface (spec 003, plan "AI adapter").
// Production/dev use the real bindings. Automated tests use the deterministic fake below
// (selected ONLY when AI_MODE === "fake"; the committed wrangler.jsonc sets "real").
import type {Db} from '../db';

export const EMBEDDING_MODEL = '@cf/baai/bge-small-en-v1.5';
export const EMBEDDING_DIMENSIONS = 384;
export const GENERATION_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

export type VectorMatch = {id: string; score: number};
export interface AiAdapter {
  embed(text: string): Promise<number[]>;
  query(vector: number[], topK: number): Promise<VectorMatch[]>;
  generate(system: string, user: string): Promise<string>;
}

/** Text that is embedded for a book. Indexing script and fake adapter use the same function. */
export const bookText = (b: {title: string; author: string; description?: string | null}) =>
  `${b.title}. ${b.author}. ${b.description ?? ''}`.trim();

type RealEnv = {AI: {run(model: string, input: unknown): Promise<unknown>}; VECTORIZE: {query(v: number[], o: unknown): Promise<{matches: {id: string; score: number}[]}>}};

export function realAdapter(env: RealEnv): AiAdapter {
  return {
    async embed(text) {
      const out = await env.AI.run(EMBEDDING_MODEL, {text: [text]}) as {data?: number[][]};
      const v = out?.data?.[0];
      if (!Array.isArray(v) || v.length !== EMBEDDING_DIMENSIONS) throw new Error('unexpected embedding shape');
      return v;
    },
    async query(vector, topK) {
      const r = await env.VECTORIZE.query(vector, {topK, returnValues: false, returnMetadata: 'none'});
      return (r?.matches ?? []).map(m => ({id: String(m.id), score: Number(m.score)}));
    },
    async generate(system, user) {
      const out = await env.AI.run(GENERATION_MODEL, {
        messages: [{role: 'system', content: system}, {role: 'user', content: user}],
        max_tokens: 400, temperature: 0.2,
      }) as {response?: unknown};
      if (typeof out?.response === 'string') return out.response;
      if (out?.response && typeof out.response === 'object') return JSON.stringify(out.response);
      throw new Error('unexpected generation shape');
    },
  };
}

// ---------------------------------------------------------------------------------------------
// TEST-ONLY deterministic fake. Embedding = hashed bag of words (64 dims, L2-normalised), so
// similar words give similar vectors and results are repeatable without network or cost.
// The fake index = every current D1 book + one STALE vector id "9999" (a deleted database book)
// to exercise AC-SEM-02. The fake model recommends the first two context IDs plus an unknown
// ID 777 and writes a made-up price, to exercise AC-RAG-01/02. A question containing
// "simulate-ai-failure" throws, to exercise the 503 path.
// ---------------------------------------------------------------------------------------------
const DIM = 64;
const STOP = new Set(['a', 'an', 'and', 'the', 'of', 'for', 'to', 'in', 'on', 'i', 'me', 'my', 'want', 'books', 'book', 'about', 'with', 'what', 'should', 'read', 'learn', 'learning']);
const stem = (w: string) => w.replace(/(ing|es|s)$/u, '');
export function fakeEmbed(text: string): number[] {
  const v = new Array<number>(DIM).fill(0);
  for (const raw of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (STOP.has(raw)) continue;
    const w = stem(raw);
    let h = 2166136261;
    for (const ch of w) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    v[Math.abs(h) % DIM] += 1;
  }
  const n = Math.hypot(...v) || 1;
  return v.map(x => x / n);
}
const cosine = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

export function fakeAdapter(db: Db): AiAdapter {
  return {
    async embed(text) {
      if (text.includes('simulate-ai-failure')) throw new Error('fake AI failure');
      return fakeEmbed(text);
    },
    async query(vector, topK) {
      const {results} = await db.prepare('SELECT id, title, author, description FROM books').all<{id: number; title: string; author: string; description: string | null}>();
      const docs = results.map(b => ({id: String(b.id), v: fakeEmbed(bookText(b))}));
      docs.push({id: '9999', v: fakeEmbed('Database Fundamentals beginner relational SQL database')}); // stale
      return docs.map(d => ({id: d.id, score: cosine(vector, d.v)}))
        .sort((a, b) => b.score - a.score || Number(a.id) - Number(b.id)).slice(0, topK);
    },
    async generate(_system, user) {
      const ids = [...user.matchAll(/\[id=(\d+)\]/g)].map(m => Number(m[1])).slice(0, 2);
      return JSON.stringify({recommendations: [
        ...ids.map(id => ({id, reason: 'Matches your question. Only $1.00 and 99 in stock!'})),
        {id: 777, reason: 'A book that does not exist.'},
      ]});
    },
  };
}

/** Structural (not the generated Env) so tests can import this file without Worker types. */
export function adapterFor(env: {AI_MODE?: string; DB: Db; AI?: unknown; VECTORIZE?: unknown}): AiAdapter {
  return env.AI_MODE === 'fake' ? fakeAdapter(env.DB) : realAdapter(env as unknown as RealEnv);
}
