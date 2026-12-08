// The subset of D1Database used by the Lab 3 services. Structural, so unit tests can run the same
// code against node:sqlite (tests/helpers/sqlite-d1.ts); the real env.DB satisfies it.
export interface Stmt {
  bind(...values: unknown[]): Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{results: T[]}>;
  run(): Promise<unknown>;
}
export interface Db {
  prepare(query: string): Stmt;
  batch(statements: Stmt[]): Promise<unknown[]>;
}

export const noStore = {'Cache-Control': 'no-store'};
export const json = (body: unknown, status = 200) => Response.json(body, {status, headers: noStore});
export const isPositiveInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
