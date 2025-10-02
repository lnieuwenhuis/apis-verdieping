# Hono REST Backend

A traditional RESTful API backend built with Hono.js, TypeScript, and SQLite. This backend provides a complete blog management system with authentication, posts, authors, and categories.

## Features

- **RESTful API Design**: Traditional REST endpoints following HTTP conventions
- **JWT Authentication**: Secure token-based authentication with session management
- **Role-based Authorization**: Admin and author roles with different permissions
- **SQLite Database**: Lightweight database with automatic migrations and seeding
- **TypeScript**: Full type safety throughout the application
- **Input Validation**: Zod schemas for request validation
- **CORS Support**: Cross-origin resource sharing for frontend integration
- **Error Handling**: Comprehensive error handling and logging

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Initialize the database**:
   ```bash
   npm run migrate
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:3002`

## API Endpoints

### Authentication

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/login` | Login with email/password | No |
| POST | `/api/auth/register` | Register new user | No |
| POST | `/api/auth/logout` | Logout current user | Yes |
| GET | `/api/auth/me` | Get current user info | Yes |

### Posts

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/posts` | Get all posts | No |
| GET | `/api/posts/:id` | Get single post | No |
| POST | `/api/posts` | Create new post | Yes |
| PUT | `/api/posts/:id` | Update post | Yes (author/admin) |
| DELETE | `/api/posts/:id` | Delete post | Yes (author/admin) |

### Authors

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/authors` | Get all authors | No |
| GET | `/api/authors/:id` | Get single author | No |
| PUT | `/api/authors/:id` | Update author | Yes (self/admin) |
| DELETE | `/api/authors/:id` | Delete author | Yes (admin only) |

### Categories

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/categories` | Get all categories | No |
| GET | `/api/categories/:id` | Get single category | No |
| POST | `/api/categories` | Create category | Yes (admin only) |
| PUT | `/api/categories/:id` | Update category | Yes (admin only) |
| DELETE | `/api/categories/:id` | Delete category | Yes (admin only) |

## Example Usage

### Login
```bash
curl -X POST http://localhost:3002/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}' \
  -c cookies.txt
```

### Get Posts
```bash
curl -X GET http://localhost:3002/api/posts
```

### Create Post (authenticated)
```bash
curl -X POST http://localhost:3002/api/posts \
  -H "Content-Type: application/json" \
  -d '{"title":"My Post","content":"Post content","category_id":1}' \
  -b cookies.txt
```

### Get Authors with Stats
```bash
curl -X GET "http://localhost:3002/api/authors?include_stats=true"
```

## Database Schema

### Authors
- `id`: Primary key
- `name`: Author name
- `email`: Unique email address
- `password_hash`: Hashed password
- `bio`: Author biography
- `role`: 'admin' or 'author'
- `created_at`, `updated_at`: Timestamps

### Categories
- `id`: Primary key
- `name`: Category name (unique)
- `description`: Category description
- `created_at`, `updated_at`: Timestamps

### Posts
- `id`: Primary key
- `title`: Post title
- `content`: Post content
- `excerpt`: Post excerpt
- `author_id`: Foreign key to authors
- `category_id`: Foreign key to categories
- `published`: Boolean publication status
- `created_at`, `updated_at`: Timestamps

### Sessions
- `id`: Primary key
- `author_id`: Foreign key to authors
- `token`: JWT token
- `expires_at`: Token expiration
- `created_at`: Timestamp

## Default Users

The database is seeded with two default users:

1. **Admin User**
   - Email: `john@example.com`
   - Password: `password123`
   - Role: `admin`

2. **Author User**
   - Email: `jane@example.com`
   - Password: `password456`
   - Role: `author`

## Query Parameters

### Posts
- `published`: Filter by publication status (`true`/`false`)
- `author_id`: Filter by author ID
- `category_id`: Filter by category ID
- `include_relations`: Include author and category data (`true`/`false`)

### Authors & Categories
- `include_stats`: Include post count statistics (`true`/`false`)

## Error Responses

All endpoints return consistent error responses:

```json
{
  "error": "Error message",
  "details": [] // Optional validation details
}
```

Common HTTP status codes:
- `400`: Bad Request (validation errors)
- `401`: Unauthorized (authentication required)
- `403`: Forbidden (insufficient permissions)
- `404`: Not Found
- `409`: Conflict (duplicate data)
- `500`: Internal Server Error

## Development

### Scripts
- `npm run dev`: Start development server with hot reload
- `npm run build`: Build for production
- `npm start`: Start production server
- `npm run migrate`: Initialize and seed database

### Project Structure
```
src/
├── auth/           # Authentication middleware
├── database/       # Database models and connection
├── routes/         # API route handlers
└── index.ts        # Main server file
```

## Comparison with RPC Backend

This REST backend provides a traditional HTTP API design compared to the RPC-style backend. Key differences:

- **REST**: Resource-based URLs (`/api/posts`, `/api/authors`)
- **RPC**: Action-based URLs (`/api/getPosts`, `/api/createPost`)
- **REST**: HTTP methods indicate actions (GET, POST, PUT, DELETE)
- **RPC**: POST method with action in URL or body
- **REST**: Standard HTTP status codes
- **RPC**: Custom response formats

Both backends provide the same functionality but with different API design philosophies.