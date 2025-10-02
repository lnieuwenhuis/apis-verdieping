import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { requireAuth, requireAdmin, getAuthContext } from '../auth/auth';
import db from '../database/database';
import { Post, PostWithRelations, NewPost, UpdatePost } from '../database/models';

const posts = new Hono();

// Create post schema
const createPostSchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional(),
  content: z.string().min(1),
  published: z.boolean().optional().default(false),
  category_ids: z.array(z.number()).optional()
});

// Update post schema
const updatePostSchema = z.object({
  title: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  description: z.string().optional(),
  content: z.string().min(1).optional(),
  published: z.boolean().optional(),
  category_ids: z.array(z.number()).optional()
});

// Helper function to get post with relations
async function getPostWithRelations(postId: number): Promise<PostWithRelations | null> {
  const post = await db.get('SELECT * FROM posts WHERE id = ?', [postId]);
  if (!post) return null;

  const author = await db.get('SELECT * FROM authors WHERE id = ?', [post.author_id]);
  const categories = await db.all(`
    SELECT c.* FROM categories c
    JOIN post_categories pc ON c.id = pc.category_id
    WHERE pc.post_id = ?
  `, [postId]);

  return {
    ...post,
    author,
    categories
  };
}

// Helper function to get posts with relations
async function getPostsWithRelations(whereClause = '', params: any[] = []): Promise<PostWithRelations[]> {
  const query = `SELECT * FROM posts ${whereClause} ORDER BY created_at DESC`;
  const posts = await db.all(query, params);

  const postsWithRelations = await Promise.all(
    posts.map(async (post: any) => {
      const author = await db.get('SELECT * FROM authors WHERE id = ?', [post.author_id]);
      const categories = await db.all(`
        SELECT c.* FROM categories c
        JOIN post_categories pc ON c.id = pc.category_id
        WHERE pc.post_id = ?
      `, [post.id]);

      return {
        ...post,
        author,
        categories
      };
    })
  );

  return postsWithRelations;
}

// Get all posts
posts.get('/posts', async (c) => {
  try {
    const posts = await getPostsWithRelations('WHERE published = 1');
    return c.json(posts);
  } catch (error) {
    console.error('Get posts error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Get all posts (including unpublished) - admin only
posts.get('/allPosts', async (c) => {
  try {
    requireAdmin(c);
    const posts = await getPostsWithRelations();
    return c.json(posts);
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Get all posts error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Get post by ID
posts.get('/post/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid post ID' }, 400);
    }

    const post = await getPostWithRelations(id);
    if (!post) {
      return c.json({ error: 'Post not found' }, 404);
    }

    // Check if post is published or user is admin/author
    const auth = getAuthContext(c);
    if (!post.published && (!auth.user || (auth.user.role !== 'admin' && auth.user.id !== post.author_id))) {
      return c.json({ error: 'Post not found' }, 404);
    }

    return c.json(post);
  } catch (error) {
    console.error('Get post error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Get post by slug
posts.get('/postBySlug/:slug', async (c) => {
  try {
    const slug = c.req.param('slug');
    const post = await db.get('SELECT * FROM posts WHERE slug = ?', [slug]);
    
    if (!post) {
      return c.json({ error: 'Post not found' }, 404);
    }

    const postWithRelations = await getPostWithRelations(post.id);
    if (!postWithRelations) {
      return c.json({ error: 'Post not found' }, 404);
    }

    // Check if post is published or user is admin/author
    const auth = getAuthContext(c);
    if (!postWithRelations.published && (!auth.user || (auth.user.role !== 'admin' && auth.user.id !== postWithRelations.author_id))) {
      return c.json({ error: 'Post not found' }, 404);
    }

    return c.json(postWithRelations);
  } catch (error) {
    console.error('Get post by slug error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Get posts by author
posts.get('/postsByAuthor/:authorId', async (c) => {
  try {
    const authorId = parseInt(c.req.param('authorId'));
    if (isNaN(authorId)) {
      return c.json({ error: 'Invalid author ID' }, 400);
    }

    const posts = await getPostsWithRelations('WHERE author_id = ? AND published = 1', [authorId]);
    return c.json(posts);
  } catch (error) {
    console.error('Get posts by author error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Create post
posts.post('/createPost', zValidator('json', createPostSchema), async (c) => {
  try {
    const auth = requireAuth(c);
    const { title, slug, description, content, published, category_ids } = c.req.valid('json');

    // Check if slug already exists
    const existingPost = await db.get('SELECT id FROM posts WHERE slug = ?', [slug]);
    if (existingPost) {
      return c.json({ error: 'Slug already exists' }, 400);
    }

    // Create post
    const result = await db.run(
      'INSERT INTO posts (title, slug, description, content, published, author_id) VALUES (?, ?, ?, ?, ?, ?)',
      [title, slug, description || '', content, published ? 1 : 0, auth.user!.id]
    );

    const postId = result.lastID!;

    // Add categories if provided
    if (category_ids && category_ids.length > 0) {
      for (const categoryId of category_ids) {
        await db.run(
          'INSERT INTO post_categories (post_id, category_id) VALUES (?, ?)',
          [postId, categoryId]
        );
      }
    }

    const post = await getPostWithRelations(postId);
    return c.json(post);
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Create post error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Update post
posts.put('/updatePost/:id', zValidator('json', updatePostSchema), async (c) => {
  try {
    const auth = requireAuth(c);
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid post ID' }, 400);
    }

    const { title, slug, description, content, published, category_ids } = c.req.valid('json');

    // Check if post exists
    const existingPost = await db.get('SELECT * FROM posts WHERE id = ?', [id]);
    if (!existingPost) {
      return c.json({ error: 'Post not found' }, 404);
    }

    // Check permissions (admin or author)
    if (auth.user!.role !== 'admin' && auth.user!.id !== existingPost.author_id) {
      return c.json({ error: 'Permission denied' }, 403);
    }

    // Check if slug already exists (excluding current post)
    if (slug) {
      const slugExists = await db.get('SELECT id FROM posts WHERE slug = ? AND id != ?', [slug, id]);
      if (slugExists) {
        return c.json({ error: 'Slug already exists' }, 400);
      }
    }

    // Build update query
    const updates: string[] = [];
    const params: any[] = [];

    if (title !== undefined) {
      updates.push('title = ?');
      params.push(title);
    }
    if (slug !== undefined) {
      updates.push('slug = ?');
      params.push(slug);
    }
    if (description !== undefined) {
      updates.push('description = ?');
      params.push(description);
    }
    if (content !== undefined) {
      updates.push('content = ?');
      params.push(content);
    }
    if (published !== undefined) {
      updates.push('published = ?');
      params.push(published ? 1 : 0);
    }

    if (updates.length > 0) {
      updates.push('updated_at = datetime("now")');
      params.push(id);
      
      await db.run(
        `UPDATE posts SET ${updates.join(', ')} WHERE id = ?`,
        params
      );
    }

    // Update categories if provided
    if (category_ids !== undefined) {
      // Remove existing categories
      await db.run('DELETE FROM post_categories WHERE post_id = ?', [id]);
      
      // Add new categories
      for (const categoryId of category_ids) {
        await db.run(
          'INSERT INTO post_categories (post_id, category_id) VALUES (?, ?)',
          [id, categoryId]
        );
      }
    }

    const post = await getPostWithRelations(id);
    return c.json(post);
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Update post error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// Delete post
posts.delete('/deletePost/:id', async (c) => {
  try {
    const auth = requireAuth(c);
    const id = parseInt(c.req.param('id'));
    if (isNaN(id)) {
      return c.json({ error: 'Invalid post ID' }, 400);
    }

    // Check if post exists
    const existingPost = await db.get('SELECT * FROM posts WHERE id = ?', [id]);
    if (!existingPost) {
      return c.json({ error: 'Post not found' }, 404);
    }

    // Check permissions (admin or author)
    if (auth.user!.role !== 'admin' && auth.user!.id !== existingPost.author_id) {
      return c.json({ error: 'Permission denied' }, 403);
    }

    // Delete post categories first
    await db.run('DELETE FROM post_categories WHERE post_id = ?', [id]);
    
    // Delete post
    await db.run('DELETE FROM posts WHERE id = ?', [id]);

    return c.json({ message: 'Post deleted successfully' });
  } catch (error) {
    if (error instanceof Error && error.message.includes('required')) {
      return c.json({ error: error.message }, 401);
    }
    console.error('Delete post error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export default posts;