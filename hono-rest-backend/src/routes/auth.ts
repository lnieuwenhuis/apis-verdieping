import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import { db } from '../database/database';
import { generateToken, hashPassword, verifyPassword, authMiddleware } from '../auth/auth';
import { Author } from '../database/models';

type Variables = {
  author: Author;
};

const auth = new Hono<{ Variables: Variables }>();

// Validation schemas
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  bio: z.string().optional()
});

// POST /auth/login
auth.post('/login', async (c) => {
  try {
    const body = await c.req.json();
    const { email, password } = loginSchema.parse(body);

    // Find author by email
    const author = await db.get(
      'SELECT * FROM authors WHERE email = ?',
      [email]
    );

    if (!author) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, author.password_hash);
    if (!isValidPassword) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    // Generate JWT token
    const token = generateToken(author.id);

    // Store session in database
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    await db.run(
      'INSERT INTO sessions (author_id, token, expires_at) VALUES (?, ?, ?)',
      [author.id, token, expiresAt.toISOString()]
    );

    // Set HTTP-only cookie
    setCookie(c, 'session_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'Lax',
      maxAge: 60 * 60 * 24 * 7 // 7 days
    });

    // Return author data (without password)
    const { password_hash, ...authorData } = author;
    return c.json({
      token,
      author: authorData
    });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Login error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// POST /auth/register
auth.post('/register', async (c) => {
  try {
    const body = await c.req.json();
    const { name, email, password, bio } = registerSchema.parse(body);

    // Check if author already exists
    const existingAuthor = await db.get(
      'SELECT id FROM authors WHERE email = ?',
      [email]
    );

    if (existingAuthor) {
      return c.json({ error: 'Email already registered' }, 409);
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create new author
    const result = await db.run(
      'INSERT INTO authors (name, email, password_hash, bio, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, passwordHash, bio || null, 'author']
    );

    // Get the created author
    const newAuthor = await db.get(
      'SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?',
      [result.lastID]
    );

    // Generate JWT token
    const token = generateToken(newAuthor.id);

    // Store session in database
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    await db.run(
      'INSERT INTO sessions (author_id, token, expires_at) VALUES (?, ?, ?)',
      [newAuthor.id, token, expiresAt.toISOString()]
    );

    // Set HTTP-only cookie
    setCookie(c, 'session_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'Lax',
      maxAge: 60 * 60 * 24 * 7 // 7 days
    });

    return c.json({
      token,
      author: newAuthor
    }, 201);

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Register error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// POST /auth/logout
auth.post('/logout', authMiddleware, async (c) => {
  try {
    const author = c.get('author') as Author;

    // Remove session from database
    await db.run(
      'DELETE FROM sessions WHERE author_id = ?',
      [author.id]
    );

    // Clear cookie
    deleteCookie(c, 'session_token');

    return c.json({ message: 'Logged out successfully' });

  } catch (error) {
    console.error('Logout error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// GET /auth/me
auth.get('/me', authMiddleware, async (c) => {
  try {
    const author = c.get('author') as Author;
    return c.json({ author });

  } catch (error) {
    console.error('Me error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export default auth;