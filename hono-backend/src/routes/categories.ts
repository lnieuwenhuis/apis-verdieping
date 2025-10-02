import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { requireAuth, requireAdmin } from '../auth/auth';
import db from '../database/database';
import { Category, NewCategory, UpdateCategory } from '../database/models';

const categories = new Hono();

// Create category schema
const createCategorySchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1)
});

// Update category schema
const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).optional()
});

// Get all categories
categories.get('/categories', async (c) => {
  try {
    const categoriesData = await db.all('SELECT * FROM categories ORDER BY name ASC');
    return c.json(categoriesData);
  } catch (error) {
    console.error('Get categories error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Get category by ID
categories.get('/category/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid category ID' }, 400);
    }

    const category = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    if (!category) {
      return c.json({ error: 'Category not found' }, 404);
    }

    return c.json(category);
  } catch (error) {
    console.error('Get category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Create category (admin only)
categories.post('/createCategory', zValidator('json', createCategorySchema), async (c) => {
  try {
    requireAdmin(c);
    const { name, slug } = c.req.valid('json');

    // Check if category with same name or slug already exists
    const existingCategory = await db.get('SELECT id FROM categories WHERE name = ? OR slug = ?', [name, slug]);
    if (existingCategory) {
      return c.json({ error: 'Category with this name or slug already exists' }, 400);
    }

    // Create category
    const result = await db.run(
      'INSERT INTO categories (name, slug) VALUES (?, ?)',
      [name, slug]
    );

    const categoryId = result.lastID!;
    const category = await db.get('SELECT * FROM categories WHERE id = ?', [categoryId]);

    return c.json(category);
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Create category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Update category (admin only)
categories.put('/updateCategory/:id', zValidator('json', updateCategorySchema), async (c) => {
  try {
    requireAdmin(c);
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid category ID' }, 400);
    }

    const { name, slug } = c.req.valid('json');

    // Check if category exists
    const existingCategory = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    if (!existingCategory) {
      return c.json({ error: 'Category not found' }, 404);
    }

    // Check if name or slug already exists (excluding current category)
    if (name || slug) {
      const conditions: string[] = [];
      const params: any[] = [];

      if (name) {
        conditions.push('name = ?');
        params.push(name);
      }
      if (slug) {
        conditions.push('slug = ?');
        params.push(slug);
      }

      params.push(id);
      const duplicateCategory = await db.get(
        `SELECT id FROM categories WHERE (${conditions.join(' OR ')}) AND id != ?`,
        params
      );

      if (duplicateCategory) {
        return c.json({ error: 'Category with this name or slug already exists' }, 400);
      }
    }

    // Build update query
    const updates: string[] = [];
    const updateParams: any[] = [];

    if (name !== undefined) {
      updates.push('name = ?');
      updateParams.push(name);
    }
    if (slug !== undefined) {
      updates.push('slug = ?');
      updateParams.push(slug);
    }

    if (updates.length > 0) {
      updates.push('updated_at = datetime("now")');
      updateParams.push(id);
      
      await db.run(
        `UPDATE categories SET ${updates.join(', ')} WHERE id = ?`,
        updateParams
      );
    }

    const category = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    return c.json(category);
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Update category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Delete category (admin only)
categories.delete('/deleteCategory/:id', async (c) => {
  try {
    requireAdmin(c);
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid category ID' }, 400);
    }

    // Check if category exists
    const existingCategory = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    if (!existingCategory) {
      return c.json({ error: 'Category not found' }, 404);
    }

    // Check if category is used by posts
    const categoryPosts = await db.get('SELECT COUNT(*) as count FROM post_categories WHERE category_id = ?', [id]);
    if (categoryPosts.count > 0) {
      return c.json({ error: 'Cannot delete category that is used by posts' }, 400);
    }

    // Delete category
    await db.run('DELETE FROM categories WHERE id = ?', [id]);

    return c.json({ message: 'Category deleted successfully' });
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Delete category error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export default categories;