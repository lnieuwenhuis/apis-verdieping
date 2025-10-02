import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import db from '../database/database';
import { Author, Session } from '../database/models';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const SESSION_COOKIE_NAME = 'session_token';

export interface AuthContext {
  user?: Author;
  session?: Session;
}

export class AuthService {
  static async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  static async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  static generateToken(payload: any): string {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
  }

  static verifyToken(token: string): any {
    try {
      return jwt.verify(token, JWT_SECRET);
    } catch {
      return null;
    }
  }

  static async createSession(authorId: number): Promise<Session> {
    const token = this.generateToken({ authorId });
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const result = await db.run(
      'INSERT INTO sessions (author_id, token, expires_at) VALUES (?, ?, ?)',
      [authorId, token, expiresAt.toISOString()]
    );

    return {
      id: result.lastID!,
      author_id: authorId,
      token,
      expires_at: expiresAt.toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
  }

  static async getSessionByToken(token: string): Promise<Session | null> {
    const session = await db.get(
      'SELECT * FROM sessions WHERE token = ? AND expires_at > datetime("now")',
      [token]
    );

    if (!session) return null;

    return {
      id: session.id,
      author_id: session.author_id,
      token: session.token,
      expires_at: session.expires_at,
      created_at: session.created_at,
      updated_at: session.updated_at
    };
  }

  static async deleteSession(token: string): Promise<void> {
    await db.run('DELETE FROM sessions WHERE token = ?', [token]);
  }

  static async getAuthorById(id: number): Promise<Author | null> {
    const author = await db.get('SELECT * FROM authors WHERE id = ?', [id]);
    
    if (!author) return null;

    return {
      id: author.id,
      name: author.name,
      email: author.email,
      password: author.password,
      bio: author.bio,
      role: author.role,
      created_at: author.created_at,
      updated_at: author.updated_at
    };
  }

  static async getAuthorByEmail(email: string): Promise<Author | null> {
    const author = await db.get('SELECT * FROM authors WHERE email = ?', [email]);
    
    if (!author) return null;

    return {
      id: author.id,
      name: author.name,
      email: author.email,
      password: author.password,
      bio: author.bio,
      role: author.role,
      created_at: author.created_at,
      updated_at: author.updated_at
    };
  }
}

// Middleware to extract auth context from request
export async function authMiddleware(c: Context, next: () => Promise<void>) {
  const authHeader = c.req.header('Authorization');
  const cookieToken = getCookie(c, SESSION_COOKIE_NAME);
  
  let token = cookieToken;
  
  // Check Authorization header format: "Bearer <token>"
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  }

  if (token) {
    const session = await AuthService.getSessionByToken(token);
    if (session) {
      const user = await AuthService.getAuthorById(session.author_id);
      if (user) {
        c.set('auth', { user, session });
      }
    }
  }

  await next();
}

// Helper to get auth context from Hono context
export function getAuthContext(c: Context): AuthContext {
  return c.get('auth') || {};
}

// Helper to require authentication
export function requireAuth(c: Context): AuthContext {
  const auth = getAuthContext(c);
  if (!auth.user) {
    throw new Error('Authentication required');
  }
  return auth;
}

// Helper to require admin role
export function requireAdmin(c: Context): AuthContext {
  const auth = requireAuth(c);
  if (auth.user!.role !== 'admin') {
    throw new Error('Admin access required');
  }
  return auth;
}