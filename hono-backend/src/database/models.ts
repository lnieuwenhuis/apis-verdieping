export interface Author {
  id: number;
  name: string;
  email: string;
  password: string;
  bio: string;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: number;
  title: string;
  slug: string;
  description: string;
  content: string;
  published: boolean;
  author_id: number;
  created_at: string;
  updated_at: string;
}

export interface PostCategory {
  post_id: number;
  category_id: number;
}

export interface Session {
  id: number;
  token: string;
  author_id: number;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

// Extended types with relations for API responses
export interface PostWithRelations extends Post {
  author: Author;
  categories: Category[];
}

export interface AuthorWithPosts extends Author {
  posts: Post[];
}

export interface CategoryWithPosts extends Category {
  posts: Post[];
}

// Input types for API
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

export interface NewPost {
  title: string;
  slug: string;
  description?: string;
  content: string;
  published?: boolean;
  author_id: number;
  category_ids?: number[];
}

export interface UpdatePost {
  id: number;
  title?: string;
  slug?: string;
  description?: string;
  content?: string;
  published?: boolean;
  category_ids?: number[];
}

export interface NewAuthor {
  name: string;
  email: string;
  password: string;
  bio?: string;
}

export interface UpdateAuthor {
  id: number;
  name?: string;
  email?: string;
  password?: string;
  bio?: string;
}

export interface NewCategory {
  name: string;
  slug: string;
}

export interface UpdateCategory {
  id: number;
  name?: string;
  slug?: string;
}

export interface AuthPayload {
  token: string;
  author: Author;
}