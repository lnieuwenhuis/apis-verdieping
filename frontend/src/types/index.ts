// Shared type definitions for the application

export interface Author {
  id: string;
  name: string;
  email: string;
  bio?: string;
  role?: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: string;
}

export interface Post {
  id: string;
  title: string;
  content: string;
  slug: string;
  excerpt?: string;
  description?: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
  author: Author;
  categories: Category[];
  category?: Category; // For backward compatibility
}

export interface AuthPayload {
  token: string;
  author: Author;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  bio?: string;
}

export interface CreatePostInput {
  title: string;
  content: string;
  published: boolean;
  categoryIds: string[];
}

export interface UpdatePostInput {
  id: string;
  title?: string;
  content?: string;
  published?: boolean;
  categoryIds?: string[];
}