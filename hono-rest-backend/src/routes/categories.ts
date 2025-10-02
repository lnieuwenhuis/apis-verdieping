import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../database/database';
import { authMiddleware, adminMiddleware, optionalAuthMiddleware } from '../auth/auth';
import { Author, Category, CategoryWithStats } from '../database/models';

type Variables = {
  author: Author;
};

const categories = new Hono<{ Variables: Variables }>();

// Validation schemas
const createCategorySchema = z.object({
  name: z.string().min(2).max(50),
  description: z.string().optional()
});

const updateCategorySchema = z.object({
  name: z.string().min(2).max(50).optional(),
  description: z.string().optional()
});

// GET /categories - Get all categories
categories.get('/', async (c) => {
  try {
    const includeStats = c.req.query('include_stats') === 'true';

    let query = `
      SELECT 
        c.id, c.name, c.description, c.created_at, c.updated_at
        ${includeStats ? ', COUNT(p.id) as post_count' : ''}
      FROM categories c
      ${includeStats ? 'LEFT JOIN posts p ON c.id = p.category_id' : ''}
      ${includeStats ? 'GROUP BY c.id' : ''}
      ORDER BY c.name ASC
    `;

    const categoriesData = await db.all(query);

    const categories: (Category | CategoryWithStats)[] = categoriesData.map((category: any) => {
      const baseCategory: Category = {
        id: category.id,
        name: category.name,
        description: category.description,
        created_at: category.created_at,
        updated_at: category.updated_at
      };

      if (includeStats) {
        return {
          ...baseCategory,
          post_count: category.post_count || 0
        } as CategoryWithStats;
      }

      return baseCategory;
    });

    return c.json({ categories });

  } catch (error) {
    console.error('Get categories error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// GET /categories/:id - Get single category
categories.get('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const includeStats = c.req.query('include_stats') === 'true';

    if (isNaN(id)) {
      return c.json({ error: 'Invalid category ID' }, 400);
    }

    let query = `
      SELECT 
        c.id, c.name, c.description, c.created_at, c.updated_at
        ${includeStats ? ', COUNT(p.id) as post_count' : ''}
      FROM categories c
      ${includeStats ? 'LEFT JOIN posts p ON c.id = p.category_id' : ''}
      WHERE c.id = ?
      ${includeStats ? 'GROUP BY c.id' : ''}
    `;

    const categoryData = await db.get(query, [id]);

    if (!categoryData) {
      return c.json({ error: 'Category not found' }, 404);
    }

    const category: Category | CategoryWithStats = {
      id: categoryData.id,
      name: categoryData.name,
      description: categoryData.description,
      created_at: categoryData.created_at,
      updated_at: categoryData.updated_at,
      ...(includeStats && { post_count: categoryData.post_count || 0 })
    };

    return c.json({ category });

  } catch (error) {
    console.error('Get category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// POST /categories - Create new category (admin only)
categories.post('/', authMiddleware, adminMiddleware, async (c) => {
  try {
    const body = await c.req.json();
    const categoryData = createCategorySchema.parse(body);

    // Check if category name already exists
    const existingCategory = await db.get('SELECT id FROM categories WHERE name = ?', [categoryData.name]);
    if (existingCategory) {
      return c.json({ error: 'Category name already exists' }, 409);
    }

    // Create category
    const result = await db.run(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [categoryData.name, categoryData.description || null]
    );

    // Get created category
    const newCategory = await db.get(
      'SELECT id, name, description, created_at, updated_at FROM categories WHERE id = ?',
      [result.lastID]
    );

    return c.json({ category: newCategory }, 201);

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Create category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// PUT /categories/:id - Update category (admin only)
categories.put('/:id', authMiddleware, adminMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    if (isNaN(id)) {
      return c.json({ error: 'Invalid category ID' }, 400);
    }

    const body = await c.req.json();
    const updateData = updateCategorySchema.parse(body);

    // Get existing category
    const existingCategory = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    if (!existingCategory) {
      return c.json({ error: 'Category not found' }, 404);
    }

    // Check if new name already exists (if name is being updated)
    if (updateData.name && updateData.name !== existingCategory.name) {
      const nameExists = await db.get('SELECT id FROM categories WHERE name = ? AND id != ?', [updateData.name, id]);
      if (nameExists) {
        return c.json({ error: 'Category name already exists' }, 409);
      }
    }

    // Build update query
    const updateFields: string[] = [];
    const updateParams: any[] = [];

    for (const [key, value] of Object.entries(updateData)) {
      if (value !== undefined) {
        updateFields.push(`${key} = ?`);
        updateParams.push(value);
      }
    }

    if (updateFields.length === 0) {
      return c.json({ error: 'No fields to update' }, 400);
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateParams.push(id);

    await db.run(
      `UPDATE categories SET ${updateFields.join(', ')} WHERE id = ?`,
      updateParams
    );

    // Get updated category
    const updatedCategory = await db.get(
      'SELECT id, name, description, created_at, updated_at FROM categories WHERE id = ?',
      [id]
    );

    return c.json({ category: updatedCategory });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Update category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// DELETE /categories/:id - Delete category (admin only)
categories.delete('/:id', authMiddleware, adminMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));

    if (isNaN(id)) {
      return c.json({ error: 'Invalid category ID' }, 400);
    }

    // Get existing category
    const existingCategory = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    if (!existingCategory) {
      return c.json({ error: 'Category not found' }, 404);
    }

    // Check if category has posts
    const postCount = await db.get('SELECT COUNT(*) as count FROM posts WHERE category_id = ?', [id]);
    if (postCount.count > 0) {
      return c.json({ 
        error: 'Cannot delete category with existing posts. Please reassign or delete posts first.' 
      }, 409);
    }

    // Delete category
    await db.run('DELETE FROM categories WHERE id = ?', [id]);

    return c.json({ message: 'Category deleted successfully' });

  } catch (error) {
    console.error('Delete category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// GET /categories/:id/posts - Get posts by category ID
categories.get('/:id/posts', optionalAuthMiddleware, async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const author = c.get('author') as Author | undefined;
    const limit = parseInt(c.req.query('limit') || '10');
    const offset = parseInt(c.req.query('offset') || '0');

    if (isNaN(id)) {
      return c.json({ error: 'Invalid category ID' }, 400);
    }

    // First check if category exists
    const categoryExists = await db.get('SELECT id FROM categories WHERE id = ?', [id]);
    if (!categoryExists) {
      return c.json({ error: 'Category not found' }, 404);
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
      WHERE p.category_id = ?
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
    console.error('Get posts by category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export default categories;