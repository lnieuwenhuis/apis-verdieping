import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

class Database {
  private pool: Pool;

  constructor() {
    const databaseUrl = process.env.DATABASE_URL || 'postgres://postgres:password@localhost:5432/apis_db';
    this.pool = new Pool({
      connectionString: databaseUrl,
    });
  }

  // Execute a query and return the result
  async query(text: string, params: any[] = []): Promise<any> {
    // Convert '?' placeholders to PostgreSQL-style $1, $2, ... for compatibility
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
  async get(sql: string, params: any[] = []): Promise<any> {
    const result = await this.query(sql, params);
    return result.rows[0];
  }

  // Get all rows
  async all(sql: string, params: any[] = []): Promise<any[]> {
    const result = await this.query(sql, params);
    return result.rows;
  }

  // Run a query (for INSERT, UPDATE, DELETE)
  async run(sql: string, params: any[] = []): Promise<{ lastID?: number; changes: number }> {
    const result = await this.query(sql, params);
    return {
      lastID: result.rows[0]?.id,
      changes: result.rowCount || 0
    };
  }

  async init() {
    // Tables are created by the init.sql script in Docker
    // Just seed data if needed
    await this.seedData();
  }

  private async seedData() {
    // Check if data already exists
    const authorCount = await this.get('SELECT COUNT(*) as count FROM users');
    if (authorCount.count > 0) {
      return; // Data already seeded
    }

    console.log('Seeding database...');

    // Hash passwords
    const hashedPassword = await bcrypt.hash('password123', 10);

    // Insert authors (users)
    await this.query(`
      INSERT INTO users (name, email, password) VALUES 
      ($1, $2, $3),
      ($4, $5, $6),
      ($7, $8, $9)
    `, [
      'John Doe', 'john@example.com', hashedPassword,
      'Jane Smith', 'jane@example.com', hashedPassword,
      'Bob Johnson', 'bob@example.com', hashedPassword
    ]);

    console.log('Database seeded successfully');
  }

  async close() {
    await this.pool.end();
  }
}

export default new Database();