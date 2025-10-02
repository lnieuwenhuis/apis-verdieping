import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../database/database';
import { authMiddleware, adminMiddleware, optionalAuthMiddleware, hashPassword } from '../auth/auth';
import { Author, AuthorWithStats } from '../database/models';

type Variables = {
  author: Author;
};

const authors = new Hono<{ Variables: Variables }>();

// Validation schemas
const updateAuthorSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  bio: z.string().optional(),
  role: z.enum(['admin', 'author']).optional(),
  password: z.string().min(6).optional()
});

// GET /authors - Get all authors
authors.get('/', async (c) => {
  try {
    const includeStats = c.req.query('include_stats') === 'true';

    let query = `
      SELECT 
        a.id, a.name, a.email, a.bio, a.role, a.created_at, a.updated_at
        ${includeStats ? ', COUNT(p.id) as post_count' : ''}
      FROM authors a
      ${includeStats ? 'LEFT JOIN posts p ON a.id = p.author_id' : ''}
      ${includeStats ? 'GROUP BY a.id' : ''}
      ORDER BY a.created_at DESC
    `;

    const authorsData = await db.all(query);

    const authors: (Author | AuthorWithStats)[] = authorsData.map((author: any) => {
      const baseAuthor: Author = {
        id: author.id,
        name: author.name,
        email: author.email,
        bio: author.bio,
        role: author.role,
        created_at: author.created_at,
        updated_at: author.updated_at
      };

      if (includeStats) {
        return {
          ...baseAuthor,
          post_count: author.post_count || 0
        } as AuthorWithStats;
      }

      return baseAuthor;
    });

    return c.json({ authors });

  } catch (error) {
    console.error('Get authors error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// GET /authors/:id - Get single author
authors.get('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const includeStats = c.req.query('include_stats') === 'true';

    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    let query = `
      SELECT 
        a.id, a.name, a.email, a.bio, a.role, a.created_at, a.updated_at
        ${includeStats ? ', COUNT(p.id) as post_count' : ''}
      FROM authors a
      ${includeStats ? 'LEFT JOIN posts p ON a.id = p.author_id' : ''}
      WHERE a.id = ?
      ${includeStats ? 'GROUP BY a.id' : ''}
    `;

    const authorData = await db.get(query, [id]);

    if (!authorData) {
      return c.json({ error: 'Author not found' }, 404);
    }

    const author: Author | AuthorWithStats = {
      id: authorData.id,
      name: authorData.name,
      email: authorData.email,
      bio: authorData.bio,
      role: authorData.role,
      created_at: authorData.created_at,
      updated_at: authorData.updated_at,
      ...(includeStats && { post_count: authorData.post_count || 0 })
    };

    return c.json({ author });

  } catch (error) {
    console.error('Get author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// PUT /authors/:id - Update author (admin only or self)
authors.put('/:id', authMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const currentAuthor = c.get('author') as Author;

    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    const body = await c.req.json();
    const updateData = updateAuthorSchema.parse(body);

    // Get existing author
    const existingAuthor = await db.get('SELECT * FROM authors WHERE id = ?', [id]);
    if (!existingAuthor) {
      return c.json({ error: 'Author not found' }, 404);
    }

    // Check permissions
    const canEdit = currentAuthor.role === 'admin' || currentAuthor.id === id;
    if (!canEdit) {
      return c.json({ error: 'Not authorized to edit this author' }, 403);
    }

    // Only admins can change roles
    if (updateData.role && currentAuthor.role !== 'admin') {
      return c.json({ error: 'Only admins can change roles' }, 403);
    }

    // Check if email is already taken by another author
    if (updateData.email && updateData.email !== existingAuthor.email) {
      const emailExists = await db.get('SELECT id FROM authors WHERE email = ? AND id != ?', [updateData.email, id]);
      if (emailExists) {
        return c.json({ error: 'Email already taken' }, 409);
      }
    }

    // Build update query
    const updateFields: string[] = [];
    const updateParams: any[] = [];

    for (const [key, value] of Object.entries(updateData)) {
      if (value !== undefined) {
        if (key === 'password') {
          updateFields.push('password_hash = ?');
          updateParams.push(await hashPassword(value as string));
        } else {
          updateFields.push(`${key} = ?`);
          updateParams.push(value);
        }
      }
    }

    if (updateFields.length === 0) {
      return c.json({ error: 'No fields to update' }, 400);
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateParams.push(id);

    await db.run(
      `UPDATE authors SET ${updateFields.join(', ')} WHERE id = ?`,
      updateParams
    );

    // Get updated author
    const updatedAuthor = await db.get(
      'SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?',
      [id]
    );

    return c.json({ author: updatedAuthor });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Update author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// DELETE /authors/:id - Delete author (admin only)
authors.delete('/:id', authMiddleware, adminMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const currentAuthor = c.get('author') as Author;

    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    // Prevent self-deletion
    if (currentAuthor.id === id) {
      return c.json({ error: 'Cannot delete your own account' }, 400);
    }

    // Get existing author
    const existingAuthor = await db.get('SELECT * FROM authors WHERE id = ?', [id]);
    if (!existingAuthor) {
      return c.json({ error: 'Author not found' }, 404);
    }

    // Check if author has posts
    const postCount = await db.get('SELECT COUNT(*) as count FROM posts WHERE author_id = ?', [id]);
    if (postCount.count > 0) {
      return c.json({ 
        error: 'Cannot delete author with existing posts. Please reassign or delete posts first.' 
      }, 409);
    }

    // Delete author (sessions will be deleted by foreign key cascade)
    await db.run('DELETE FROM authors WHERE id = ?', [id]);

    return c.json({ message: 'Author deleted successfully' });

  } catch (error) {
    console.error('Delete author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// GET /authors/:id/posts - Get posts by author ID
authors.get('/:id/posts', optionalAuthMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const author = c.get('author') as Author | undefined;
    const limit = parseInt(c.req.query('limit') || '10');
    const offset = parseInt(c.req.query('offset') || '0');

    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    // First check if author exists
    const authorExists = await db.get('SELECT id FROM authors WHERE id = ?', [id]);
    if (!authorExists) {
      return c.json({ error: 'Author not found' }, 404);
    }

    let query = `
      SELECT 
        p.*,
        a.name as author_name,
        a.email as author_email,
        a.bio as author_bio,
        a.role as author_role,
        a.created_at as author_created_at,
        a.updated_at as author_updated_at,
        c.name as category_name,
        c.description as category_description,
        c.created_at as category_created_at,
        c.updated_at as category_updated_at
      FROM posts p
      JOIN authors a ON p.author_id = a.id
      JOIN categories c ON p.category_id = c.id
      WHERE p.author_id = ?
    `;

    const params = [id];

    // If not authenticated or not admin, only show published posts
    if (!author || author.role !== 'admin') {
      query += ' AND p.published = 1';
    }

    query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const rows = await db.all(query, params);

    const postsWithRelations = rows.map((row: any) => ({
      id: row.id,
      title: row.title,
      content: row.content,
      excerpt: row.excerpt,
      author_id: row.author_id,
      category_id: row.category_id,
      published: Boolean(row.published),
      created_at: row.created_at,
      updated_at: row.updated_at,
      author: {
        id: row.author_id,
        name: row.author_name,
        email: row.author_email,
        bio: row.author_bio,
        role: row.author_role,
        created_at: row.author_created_at,
        updated_at: row.author_updated_at
      },
      category: {
        id: row.category_id,
        name: row.category_name,
        description: row.category_description,
        created_at: row.category_created_at,
        updated_at: row.category_updated_at
      }
    }));

    return c.json({ posts: postsWithRelations });

  } catch (error) {
    console.error('Get posts by author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// POST /authors - Create new author (admin only)
authors.post('/', authMiddleware, adminMiddleware, async (c) => {
  try {
    const body = await c.req.json();
    const createAuthorSchema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(6),
      bio: z.string().optional(),
      role: z.enum(['admin', 'author']).default('author')
    });

    const authorData = createAuthorSchema.parse(body);

    // Check if email already exists
    const existingAuthor = await db.get('SELECT id FROM authors WHERE email = ?', [authorData.email]);
    if (existingAuthor) {
      return c.json({ error: 'Email already taken' }, 409);
    }

    // Hash password
    const passwordHash = await hashPassword(authorData.password);

    // Create author
    const result = await db.run(
      'INSERT INTO authors (name, email, password_hash, bio, role) VALUES (?, ?, ?, ?, ?)',
      [authorData.name, authorData.email, passwordHash, authorData.bio || null, authorData.role]
    );

    // Get created author
    const newAuthor = await db.get(
      'SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?',
      [result.lastID]
    );

    return c.json({ author: newAuthor }, 201);

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Create author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// PUT /authors/:id/role - Update author role (admin only)
authors.put('/:id/role', authMiddleware, adminMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    if (isNaN(id)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    const body = await c.req.json();
    const roleSchema = z.object({
      role: z.enum(['admin', 'author'])
    });

    const { role } = roleSchema.parse(body);

    // Check if author exists
    const existingAuthor = await db.get('SELECT * FROM authors WHERE id = ?', [id]);
    if (!existingAuthor) {
      return c.json({ error: 'Author not found' }, 404);
    }

    // Update role
    await db.run(
      'UPDATE authors SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [role, id]
    );

    // Get updated author
    const updatedAuthor = await db.get(
      'SELECT id, name, email, bio, role, created_at, updated_at FROM authors WHERE id = ?',
      [id]
    );

    return c.json({ author: updatedAuthor });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Update author role error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export default authors;