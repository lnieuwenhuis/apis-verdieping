import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../database/database';
import { authMiddleware, optionalAuthMiddleware } from '../auth/auth';
import { Author, PostWithRelations } from '../database/models';

type Variables = {
  author: Author;
};

const posts = new Hono<{ Variables: Variables }>();

// Validation schemas
const createPostSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  excerpt: z.string().optional(),
  category_id: z.number().int().positive(),
  published: z.boolean().default(false)
});

const updatePostSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.string().min(1).optional(),
  excerpt: z.string().optional(),
  category_id: z.number().int().positive().optional(),
  published: z.boolean().optional()
});

// GET /posts - Get all posts with optional filtering
posts.get('/', optionalAuthMiddleware, async (c) => {
  try {
    const author = c.get('author') as Author | undefined;
    const published = c.req.query('published');
    const category = c.req.query('category');
    const authorId = c.req.query('author');
    const limit = parseInt(c.req.query('limit') || '10');
    const offset = parseInt(c.req.query('offset') || '0');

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
    `;

    const params: any[] = [];
    const conditions: string[] = [];

    // If not authenticated or not admin, only show published posts
    if (!author || author.role !== 'admin') {
      conditions.push('p.published = 1');
    }

    if (published !== undefined) {
      conditions.push('p.published = ?');
      params.push(published === 'true' ? 1 : 0);
    }

    if (category) {
      conditions.push('c.name = ?');
      params.push(category);
    }

    if (authorId) {
      conditions.push('p.author_id = ?');
      params.push(parseInt(authorId));
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const rows = await db.all(query, params);

    const postsWithRelations: PostWithRelations[] = rows.map((row: any) => ({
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
    console.error('Get posts error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// GET /posts/slug/:slug - Get single post by slug
posts.get('/slug/:slug', optionalAuthMiddleware, async (c) => {
  try {
    const slug = c.req.param('slug');
    const author = c.get('author') as Author | undefined;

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
      WHERE p.slug = ?
    `;

    const params = [slug];

    // If not authenticated or not admin, only show published posts
    if (!author || author.role !== 'admin') {
      query += ' AND p.published = 1';
    }

    const row = await db.get(query, params);

    if (!row) {
      return c.json({ error: 'Post not found' }, 404);
    }

    const postWithRelations: PostWithRelations = {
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
    };

    return c.json({ post: postWithRelations });

  } catch (error) {
    console.error('Get post by slug error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// GET /posts/:id - Get single post
posts.get('/:id', optionalAuthMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const author = c.get('author') as Author | undefined;

    if (isNaN(id)) {
      return c.json({ error: 'Invalid post ID' }, 400);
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
      WHERE p.id = ?
    `;

    const params = [id];

    // If not authenticated or not admin, only show published posts
    if (!author || author.role !== 'admin') {
      query += ' AND p.published = 1';
    }

    const row = await db.get(query, params);

    if (!row) {
      return c.json({ error: 'Post not found' }, 404);
    }

    const postWithRelations: PostWithRelations = {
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
    };

    return c.json({ post: postWithRelations });

  } catch (error) {
    console.error('Get post error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// POST /posts - Create new post
posts.post('/', authMiddleware, async (c) => {
  try {
    const author = c.get('author') as Author;
    const body = await c.req.json();
    const { title, content, excerpt, category_id, published } = createPostSchema.parse(body);

    // Verify category exists
    const category = await db.get('SELECT id FROM categories WHERE id = ?', [category_id]);
    if (!category) {
      return c.json({ error: 'Category not found' }, 404);
    }

    // Create post
    const result = await db.run(
      'INSERT INTO posts (title, content, excerpt, author_id, category_id, published) VALUES (?, ?, ?, ?, ?, ?)',
      [title, content, excerpt || null, author.id, category_id, published ? 1 : 0]
    );

    // Get the created post with relations
    const newPost = await db.get(`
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
      WHERE p.id = ?
    `, [result.lastID]);

    const postWithRelations: PostWithRelations = {
      id: newPost.id,
      title: newPost.title,
      content: newPost.content,
      excerpt: newPost.excerpt,
      author_id: newPost.author_id,
      category_id: newPost.category_id,
      published: Boolean(newPost.published),
      created_at: newPost.created_at,
      updated_at: newPost.updated_at,
      author: {
        id: newPost.author_id,
        name: newPost.author_name,
        email: newPost.author_email,
        bio: newPost.author_bio,
        role: newPost.author_role,
        created_at: newPost.author_created_at,
        updated_at: newPost.author_updated_at
      },
      category: {
        id: newPost.category_id,
        name: newPost.category_name,
        description: newPost.category_description,
        created_at: newPost.category_created_at,
        updated_at: newPost.category_updated_at
      }
    };

    return c.json({ post: postWithRelations }, 201);

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Create post error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// PUT /posts/:id - Update post
posts.put('/:id', authMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const author = c.get('author') as Author;

    if (isNaN(id)) {
      return c.json({ error: 'Invalid post ID' }, 400);
    }

    const body = await c.req.json();
    const updateData = updatePostSchema.parse(body);

    // Get existing post
    const existingPost = await db.get('SELECT * FROM posts WHERE id = ?', [id]);
    if (!existingPost) {
      return c.json({ error: 'Post not found' }, 404);
    }

    // Check if user can edit this post (author or admin)
    if (author.role !== 'admin' && existingPost.author_id !== author.id) {
      return c.json({ error: 'Not authorized to edit this post' }, 403);
    }

    // Verify category exists if provided
    if (updateData.category_id) {
      const category = await db.get('SELECT id FROM categories WHERE id = ?', [updateData.category_id]);
      if (!category) {
        return c.json({ error: 'Category not found' }, 404);
      }
    }

    // Build update query
    const updateFields: string[] = [];
    const updateParams: any[] = [];

    Object.entries(updateData).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`${key} = ?`);
        updateParams.push(value);
      }
    });

    if (updateFields.length === 0) {
      return c.json({ error: 'No fields to update' }, 400);
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateParams.push(id);

    await db.run(
      `UPDATE posts SET ${updateFields.join(', ')} WHERE id = ?`,
      updateParams
    );

    // Get updated post with relations
    const updatedPost = await db.get(`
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
      WHERE p.id = ?
    `, [id]);

    const postWithRelations: PostWithRelations = {
      id: updatedPost.id,
      title: updatedPost.title,
      content: updatedPost.content,
      excerpt: updatedPost.excerpt,
      author_id: updatedPost.author_id,
      category_id: updatedPost.category_id,
      published: Boolean(updatedPost.published),
      created_at: updatedPost.created_at,
      updated_at: updatedPost.updated_at,
      author: {
        id: updatedPost.author_id,
        name: updatedPost.author_name,
        email: updatedPost.author_email,
        bio: updatedPost.author_bio,
        role: updatedPost.author_role,
        created_at: updatedPost.author_created_at,
        updated_at: updatedPost.author_updated_at
      },
      category: {
        id: updatedPost.category_id,
        name: updatedPost.category_name,
        description: updatedPost.category_description,
        created_at: updatedPost.category_created_at,
        updated_at: updatedPost.category_updated_at
      }
    };

    return c.json({ post: postWithRelations });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Update post error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// DELETE /posts/:id - Delete post
posts.delete('/:id', authMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const author = c.get('author') as Author;

    if (isNaN(id)) {
      return c.json({ error: 'Invalid post ID' }, 400);
    }

    // Get existing post
    const existingPost = await db.get('SELECT * FROM posts WHERE id = ?', [id]);
    if (!existingPost) {
      return c.json({ error: 'Post not found' }, 404);
    }

    // Check if user can delete this post (author or admin)
    if (author.role !== 'admin' && existingPost.author_id !== author.id) {
      return c.json({ error: 'Not authorized to delete this post' }, 403);
    }

    // Delete post
    await db.run('DELETE FROM posts WHERE id = ?', [id]);

    return c.json({ message: 'Post deleted successfully' });

  } catch (error) {
    console.error('Delete post error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export default posts;