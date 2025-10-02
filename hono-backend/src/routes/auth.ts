import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { setCookie, deleteCookie } from 'hono/cookie';
import { AuthService, requireAuth } from '../auth/auth';
import db from '../database/database';
import { LoginInput, RegisterInput, AuthPayload } from '../database/models';

const auth = new Hono();

// Login schema
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

// Register schema
const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  bio: z.string().optional()
});

// Login endpoint
auth.post('/login', zValidator('json', loginSchema), async (c) => {
  try {
    const { email, password } = c.req.valid('json');

    // Find user by email
    const user = await AuthService.getAuthorByEmail(email);
    if (!user) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    // Verify password
    const isValidPassword = await AuthService.comparePassword(password, user.password);
    if (!isValidPassword) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    // Create session
    const session = await AuthService.createSession(user.id);

    // Set cookie
    setCookie(c, 'session_token', session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 // 7 days
    });

    // Return auth payload (without password)
    const { password: _, ...userWithoutPassword } = user;
    const authPayload: AuthPayload = {
      token: session.token,
      author: userWithoutPassword as any
    };

    return c.json(authPayload);
  } catch (error) {
    console.error('Login error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Register endpoint
auth.post('/register', zValidator('json', registerSchema), async (c) => {
  try {
    const { name, email, password, bio } = c.req.valid('json');

    // Check if user already exists
    const existingUser = await AuthService.getAuthorByEmail(email);
    if (existingUser) {
      return c.json({ error: 'User already exists' }, 400);
    }

    // Hash password
    const hashedPassword = await AuthService.hashPassword(password);

    // Create user
    const result = await db.run(
      'INSERT INTO authors (name, email, password, bio, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, hashedPassword, bio || '', 'user']
    );

    const userId = result.lastID!;

    // Get created user
    const user = await AuthService.getAuthorById(userId);
    if (!user) {
      return c.json({ error: 'Failed to create user' }, 500);
    }

    // Create session
    const session = await AuthService.createSession(user.id);

    // Set cookie
    setCookie(c, 'session_token', session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 // 7 days
    });

    // Return auth payload (without password)
    const { password: _, ...userWithoutPassword } = user;
    const authPayload: AuthPayload = {
      token: session.token,
      author: userWithoutPassword as any
    };

    return c.json(authPayload);
  } catch (error) {
    console.error('Register error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Logout endpoint
auth.post('/logout', async (c) => {
  try {
    const authHeader = c.req.header('Authorization');
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }

    if (token) {
      await AuthService.deleteSession(token);
    }

    // Clear cookie
    deleteCookie(c, 'session_token');

    return c.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Get current user (me)
auth.get('/me', async (c) => {
  try {
    const auth = requireAuth(c);
    const { password: _, ...userWithoutPassword } = auth.user!;
    return c.json(userWithoutPassword);
  } catch (error) {
    return c.json({ error: 'Authentication required' }, 401);
  }
});

export default auth;