// A tiny D1-compatible adapter over node:sqlite for fast unit tests of the Lab 3 services.
// It runs the REAL migrations and seed, so the SQL under test is the SQL that ships.
// batch() = one transaction (BEGIN … COMMIT, ROLLBACK on any error), like D1 batch().
import {DatabaseSync} from 'node:sqlite';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import type {Db, Stmt} from '../../src/db';

const root = join(import.meta.dirname, '..', '..');
const plain = (r: unknown) => r === undefined ? null : {...(r as object)};

class SqliteStmt implements Stmt {
  constructor(private db: DatabaseSync, readonly sql: string, private params: unknown[] = []) {}
  bind(...values: unknown[]) { return new SqliteStmt(this.db, this.sql, values); }
  private p() { return this.params as (string | number | null)[]; }
  async first<T>() { return plain(this.db.prepare(this.sql).get(...this.p())) as T | null; }
  async all<T>() { return {results: this.db.prepare(this.sql).all(...this.p()).map(plain) as T[]}; }
  async run() { return this.runSync(); }
  runSync() { return this.db.prepare(this.sql).run(...this.p()); }
}

export class SqliteD1 implements Db {
  readonly raw: DatabaseSync;
  /** Set to make the next batch() throw before it starts (simulates a transient D1 failure). */
  failNextBatch = false;
  constructor() {
    this.raw = new DatabaseSync(':memory:');
    this.raw.exec('PRAGMA foreign_keys = ON;');
  }
  prepare(sql: string) { return new SqliteStmt(this.raw, sql); }
  async batch(statements: Stmt[]) {
    if (this.failNextBatch) { this.failNextBatch = false; throw new Error('simulated D1 outage'); }
    this.raw.exec('BEGIN');
    try {
      const out = statements.map(s => (s as SqliteStmt).runSync());
      this.raw.exec('COMMIT');
      return out;
    } catch (e) {
      this.raw.exec('ROLLBACK');
      throw e;
    }
  }
  exec(sql: string) { this.raw.exec(sql); }
  rows<T = Record<string, unknown>>(sql: string) { return this.raw.prepare(sql).all().map(plain) as T[]; }
  one<T = Record<string, unknown>>(sql: string) { return this.rows<T>(sql)[0]; }
}

/** Fresh in-memory database with every migration and the synthetic seed applied. */
export function testDb(): SqliteD1 {
  const db = new SqliteD1();
  const dir = join(root, 'migrations');
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) db.exec(readFileSync(join(dir, f), 'utf8'));
  db.exec(readFileSync(join(root, 'sql', 'seed.sql'), 'utf8'));
  return db;
}

/** Inserts a committed order exactly like the purchase batch does (order, stock, item, outbox event). */
export async function placeOrder(db: SqliteD1, bookId: number, qty: number, key = `k-${crypto.randomUUID()}`) {
  await db.batch([
    db.prepare('INSERT INTO orders (customer_id, request_key) VALUES (1, ?)').bind(key),
    db.prepare('UPDATE books SET stock = stock - ? WHERE id = ?').bind(qty, bookId),
    db.prepare(`INSERT INTO order_items (order_id, book_id, quantity, unit_price_cents)
      SELECT o.id, ?, ?, (SELECT price_cents FROM books WHERE id = ?) FROM orders o WHERE o.request_key = ?`).bind(bookId, qty, bookId, key),
    db.prepare(`INSERT INTO order_events (order_id, event_type) SELECT id, 'order.created' FROM orders WHERE request_key = ?`).bind(key),
  ]);
  return db.one<{orderId: number; eventId: number}>(
    `SELECT o.id AS orderId, e.id AS eventId FROM orders o JOIN order_events e ON e.order_id = o.id WHERE o.request_key = '${key}'`);
}
