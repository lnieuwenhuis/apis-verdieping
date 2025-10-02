-- Database initialization script for shared PostgreSQL database
-- This script creates the necessary tables for all backends

-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create categories table
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create posts table
CREATE TABLE IF NOT EXISTS posts (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    content TEXT NOT NULL,
    excerpt TEXT,
    author_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create post_categories junction table for many-to-many relationship
CREATE TABLE IF NOT EXISTS post_categories (
    post_id INTEGER REFERENCES posts(id) ON DELETE CASCADE,
    category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
    PRIMARY KEY (post_id, category_id)
);

-- Insert sample data
INSERT INTO users (name, email, password) VALUES 
    ('John Doe', 'john@example.com', '$2b$10$example_hashed_password'),
    ('Jane Smith', 'jane@example.com', '$2b$10$example_hashed_password'),
    ('Bob Johnson', 'bob@example.com', '$2b$10$example_hashed_password')
ON CONFLICT (email) DO NOTHING;

INSERT INTO categories (name, slug) VALUES 
    ('Technology', 'technology'),
    ('Programming', 'programming'),
    ('Web Development', 'web-development'),
    ('Database', 'database'),
    ('API Design', 'api-design')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO posts (title, slug, content, excerpt, author_id, category_id) VALUES 
    ('Introduction to GraphQL', 'introduction-to-graphql', 'GraphQL is a query language for APIs and a runtime for fulfilling those queries with your existing data.', 'Learn the basics of GraphQL and how it differs from REST APIs.', 1, 1),
    ('Building REST APIs with Node.js', 'building-rest-apis-with-nodejs', 'REST APIs are a fundamental part of modern web development. This post covers best practices for building them.', 'A comprehensive guide to creating robust REST APIs.', 2, 2),
    ('RPC vs REST vs GraphQL', 'rpc-vs-rest-vs-graphql', 'Understanding the differences between RPC, REST, and GraphQL can help you choose the right approach for your project.', 'Compare different API paradigms and their use cases.', 3, 5),
    ('Database Design Principles', 'database-design-principles', 'Good database design is crucial for application performance and maintainability.', 'Essential principles for designing efficient databases.', 1, 4),
    ('Modern Frontend Development', 'modern-frontend-development', 'Frontend development has evolved significantly with frameworks like React, Vue, and Angular.', 'Explore modern frontend development practices.', 2, 3)
ON CONFLICT DO NOTHING;

-- Insert post-category relationships
INSERT INTO post_categories (post_id, category_id) VALUES 
    (1, 1), (1, 5),  -- GraphQL post: Technology, API Design
    (2, 2), (2, 3),  -- REST API post: Programming, Web Development
    (3, 1), (3, 5),  -- RPC vs REST post: Technology, API Design
    (4, 4),          -- Database post: Database
    (5, 2), (5, 3)   -- Frontend post: Programming, Web Development
ON CONFLICT DO NOTHING;