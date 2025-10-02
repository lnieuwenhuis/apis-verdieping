import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { serve } from '@hono/node-server';
import { authMiddleware } from './auth/auth';
import db from './database/database';

// Import route handlers
import auth from './routes/auth';
import posts from './routes/posts';
import authors from './routes/authors';
import categories from './routes/categories';

const app = new Hono();

// Middleware
app.use('*', logger());
app.use('*', cors({
  origin: ['http://localhost:3000', 'http://localhost:5173'], // React dev servers
  credentials: true,
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization']
}));

// Auth middleware for all routes
app.use('*', authMiddleware);

// Health check
app.get('/', (c) => {
  return c.json({ message: 'Hono Blog API is running!' });
});

// Mount route handlers
app.route('/api', auth);
app.route('/api', posts);
app.route('/api', authors);
app.route('/api', categories);

// Initialize database and start server
async function startServer() {
  try {
    console.log('Initializing database...');
    await db.init();
    console.log('Database initialized successfully!');

    const port = parseInt(process.env.PORT || '3001');
    
    console.log(`Starting server on port ${port}...`);
    serve({
      fetch: app.fetch,
      port
    });
    
    console.log(`🚀 Server is running on http://localhost:${port}`);
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

// Export the app for RPC type inference
export default app;
export type AppType = typeof app;