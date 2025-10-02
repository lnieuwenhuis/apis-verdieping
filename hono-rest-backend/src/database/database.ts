import { Pool } from 'pg';

class Database {
  private pool: Pool;

  constructor() {
    const databaseUrl = process.env.DATABASE_URL || 'postgres://postgres:password@localhost:5432/apis_db';
    this.pool = new Pool({
      connectionString: databaseUrl,
    });
  }

  // Execute a query and return the raw result
  async query(text: string, params: any[] = []) {
    // Convert '?' placeholders to PostgreSQL-style $1, $2, ...
    // This allows existing SQL written with '?' to work with 'pg'.
    const transformedText = params.length
      ? text.replace(/\?/g, (() => {
          let i = 0;
          return () => `$${++i}`;
        })())
      : text;

    const client = await this.pool.connect();
    try {
      const result = await client.query(transformedText, params);
      return result;
    } finally {
      client.release();
    }
  }

  // Get a single row
  async get(sql: string, params: any[] = []) {
    const result = await this.query(sql, params);
    return result.rows[0];
  }

  // Get all rows
  async all(sql: string, params: any[] = []) {
    const result = await this.query(sql, params);
    return result.rows;
  }

  // Run a statement and return changes; lastID if RETURNING used
  async run(sql: string, params: any[] = []): Promise<{ lastID?: number; changes: number }> {
    const result = await this.query(sql, params);
    const lastID = result.rows?.[0]?.id;
    return { lastID, changes: result.rowCount || 0 };
  }

  async init(): Promise<void> {
    // Tables are managed by init.sql via Docker Compose
    // No-op here to avoid schema divergence
    return;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export const db = new Database();
export default db;