import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { requireAuth, requireAdmin, AuthService } from '../auth/auth';
import db from '../database/database';
import { Author, NewAuthor, UpdateAuthor } from '../database/models';

const authors = new Hono();

// Create author schema
const createAuthorSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  bio: z.string().optional()
});

// Update author schema
const updateAuthorSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  bio: z.string().optional()
});

// Update author role schema
const updateAuthorRoleSchema = z.object({
  role: z.enum(['user', 'admin'])
});

// Get all authors
authors.get('/authors', async (c) => {
  try {
    const authorsData = await db.all('SELECT id, name, email, bio, role, created_at, updated_at FROM authors ORDER BY created_at DESC');
    return c.json(authorsData);
  } catch (error) {
    console.error('Get authors error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Get author by ID
authors.get('/author/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    const author = await db.get('SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?', [id]);
    if (!author) {
      return c.json({ error: 'Author not found' }, 404);
    }

    return c.json(author);
  } catch (error) {
    console.error('Get author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Create author (admin only)
authors.post('/createAuthor', zValidator('json', createAuthorSchema), async (c) => {
  try {
    requireAdmin(c);
    const { name, email, password, bio } = c.req.valid('json');

    // Check if author already exists
    const existingAuthor = await AuthService.getAuthorByEmail(email);
    if (existingAuthor) {
      return c.json({ error: 'Author already exists' }, 400);
    }

    // Hash password
    const hashedPassword = await AuthService.hashPassword(password);

    // Create author
    const result = await db.run(
      'INSERT INTO authors (name, email, password, bio, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, hashedPassword, bio || '', 'user']
    );

    const authorId = result.lastID!;
    const author = await db.get('SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?', [authorId]);

    return c.json(author);
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Create author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Update author
authors.put('/updateAuthor/:id', zValidator('json', updateAuthorSchema), async (c) => {
  try {
    const auth = requireAuth(c);
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    const { name, email, password, bio } = c.req.valid('json');

    // Check if author exists
    const existingAuthor = await db.get('SELECT * FROM authors WHERE id = ?', [id]);
    if (!existingAuthor) {
      return c.json({ error: 'Author not found' }, 404);
    }

    // Check permissions (admin or self)
    if (auth.user!.role !== 'admin' && auth.user!.id !== id) {
      return c.json({ error: 'Permission denied' }, 403);
    }

    // Check if email already exists (excluding current author)
    if (email) {
      const emailExists = await db.get('SELECT id FROM authors WHERE email = ? AND id != ?', [email, id]);
      if (emailExists) {
        return c.json({ error: 'Email already exists' }, 400);
      }
    }

    // Build update query
    const updates: string[] = [];
    const params: any[] = [];

    if (name !== undefined) {
      updates.push('name = ?');
      params.push(name);
    }
    if (email !== undefined) {
      updates.push('email = ?');
      params.push(email);
    }
    if (password !== undefined) {
      const hashedPassword = await AuthService.hashPassword(password);
      updates.push('password = ?');
      params.push(hashedPassword);
    }
    if (bio !== undefined) {
      updates.push('bio = ?');
      params.push(bio);
    }

    if (updates.length > 0) {
      updates.push('updated_at = datetime("now")');
      params.push(id);
      
      await db.run(
        `UPDATE authors SET ${updates.join(', ')} WHERE id = ?`,
        params
      );
    }

    const author = await db.get('SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?', [id]);
    return c.json(author);
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Update author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Update author role (admin only)
authors.put('/updateAuthorRole/:id', zValidator('json', updateAuthorRoleSchema), async (c) => {
  try {
    requireAdmin(c);
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    const { role } = c.req.valid('json');

    // Check if author exists
    const existingAuthor = await db.get('SELECT * FROM authors WHERE id = ?', [id]);
    if (!existingAuthor) {
      return c.json({ error: 'Author not found' }, 404);
    }

    // Update role
    await db.run(
      'UPDATE authors SET role = ?, updated_at = datetime("now") WHERE id = ?',
      [role, id]
    );

    const author = await db.get('SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?', [id]);
    return c.json(author);
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Update author role error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Delete author (admin only)
authors.delete('/deleteAuthor/:id', async (c) => {
  try {
    requireAdmin(c);
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    // Check if author exists
    const existingAuthor = await db.get('SELECT * FROM authors WHERE id = ?', [id]);
    if (!existingAuthor) {
      return c.json({ error: 'Author not found' }, 404);
    }

    // Check if author has posts
    const authorPosts = await db.get('SELECT COUNT(*) as count FROM posts WHERE author_id = ?', [id]);
    if (authorPosts.count > 0) {
      return c.json({ error: 'Cannot delete author with existing posts' }, 400);
    }

    // Delete author sessions first
    await db.run('DELETE FROM sessions WHERE author_id = ?', [id]);
    
    // Delete author
    await db.run('DELETE FROM authors WHERE id = ?', [id]);

    return c.json({ message: 'Author deleted successfully' });
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Delete author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export default authors;