// Database models for the REST API
export interface Author {
  id: number;
  name: string;
  email: string;
  bio?: string;
  role: 'admin' | 'author';
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: number;
  title: string;
  content: string;
  excerpt?: string;
  author_id: number;
  category_id: number;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: number;
  author_id: number;
  token: string;
  expires_at: string;
  created_at: string;
}

// Extended models with relations
export interface PostWithRelations extends Post {
  author: Author;
  category: Category;
}

export interface AuthorWithStats extends Author {
  post_count: number;
}

export interface CategoryWithStats extends Category {
  post_count: number;
}