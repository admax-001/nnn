import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

export function createDrizzle(db: D1Like) {
  return drizzle(db as any, { schema });
}

export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[]; success?: boolean; meta?: Record<string, unknown> }>;
  run(): Promise<{ results?: unknown[]; success?: boolean; meta?: { changes?: number; last_row_id?: number } }>;
}

export interface D1Like {
  prepare(sql: string): D1StatementLike;
  batch?(statements: D1StatementLike[]): Promise<unknown[]>;
  exec?(sql: string): Promise<unknown>;
}
