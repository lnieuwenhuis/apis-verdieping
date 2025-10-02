import { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db } from '../database/database';
import { Author } from '../database/models';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

export interface AuthContext {
  author: Author;
}

// Generate JWT token
export function generateToken(authorId: number): string {
  return jwt.sign({ authorId }, JWT_SECRET, { expiresIn: '7d' });
}

// Verify JWT token
export function verifyToken(token: string): { authorId: number } | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { authorId: number };
    return decoded;
  } catch (error) {
    return null;
  }
}

// Hash password
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

// Verify password
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Authentication middleware
export async function authMiddleware(c: Context, next: Next): Promise<Response | void> {
  const authHeader = c.req.header('Authorization');
  const cookieToken = getCookie(c, 'session_token');
  
  let token: string | null = null;
  
  // Check Authorization header first
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (cookieToken) {
    token = cookieToken;
  }
  
  if (!token) {
    return c.json({ error: 'Authentication required' }, 401);
  }
  
  const decoded = verifyToken(token);
  if (!decoded) {
    return c.json({ error: 'Invalid token' }, 401);
  }
  
  // Get author from database
  const author = await db.get(
    'SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?',
    [decoded.authorId]
  );
  
  if (!author) {
    return c.json({ error: 'Author not found' }, 401);
  }
  
  // Add author to context
  c.set('author', author);
  
  await next();
}

// Admin-only middleware
export async function adminMiddleware(c: Context, next: Next): Promise<Response | void> {
  const author = c.get('author') as Author;
  
  if (!author || author.role !== 'admin') {
    return c.json({ error: 'Admin access required' }, 403);
  }
  
  await next();
}

// Optional authentication middleware (doesn't fail if no token)
export async function optionalAuthMiddleware(c: Context, next: Next): Promise<Response | void> {
  const authHeader = c.req.header('Authorization');
  const cookieToken = getCookie(c, 'session_token');
  
  let token: string | null = null;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (cookieToken) {
    token = cookieToken;
  }
  
  if (token) {
    const decoded = verifyToken(token);
    if (decoded) {
      const author = await db.get(
        'SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?',
        [decoded.authorId]
      );
      
      if (author) {
        c.set('author', author);
      }
    }
  }
  
  await next();
}