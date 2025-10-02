import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { serve } from '@hono/node-server';
import { db } from './database/database';

// Import routes
import authRoutes from './routes/auth';
import postsRoutes from './routes/posts';
import authorsRoutes from './routes/authors';
import categoriesRoutes from './routes/categories';

const app = new Hono();

// Middleware
app.use('*', logger());
app.use('*', cors({
  origin: ['http://localhost:3000', 'http://localhost:5173'], // Common frontend ports
  credentials: true,
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'Cookie']
}));

// Health check endpoint
app.get('/', (c) => {
  return c.json({ 
    message: 'Hono REST API Server',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

app.get('/health', (c) => {
  return c.json({ 
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

// API routes
app.route('/api/auth', authRoutes);
app.route('/api/posts', postsRoutes);
app.route('/api/authors', authorsRoutes);
app.route('/api/categories', categoriesRoutes);

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not Found' }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error('Server error:', err);
  return c.json({ error: 'Internal Server Error' }, 500);
});

// Initialize database and start server
async function startServer() {
  try {
    console.log('Initializing database...');
    await db.init();
    console.log('Database initialized successfully');

    const port = process.env.PORT ? parseInt(process.env.PORT) : 3002;
    
    console.log(`Starting Hono REST API server on port ${port}...`);
    
    serve({
      fetch: app.fetch,
      port
    });

    console.log(`🚀 Hono REST API server is running on http://localhost:${port}`);
    console.log(`📚 API Documentation:`);
    console.log(`   Health: GET http://localhost:${port}/health`);
    console.log(`   Auth: POST http://localhost:${port}/api/auth/login`);
    console.log(`   Posts: GET http://localhost:${port}/api/posts`);
    console.log(`   Authors: GET http://localhost:${port}/api/authors`);
    console.log(`   Categories: GET http://localhost:${port}/api/categories`);

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down server...');
  await db.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nShutting down server...');
  await db.close();
  process.exit(0);
});

startServer();