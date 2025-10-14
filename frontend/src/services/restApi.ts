// REST API service functions to match GraphQL queries
import type { 
  Author, 
  Category, 
  Post, 
  AuthPayload, 
  LoginInput, 
  RegisterInput, 
  CreatePostInput, 
  UpdatePostInput 
} from '../types';

// Use Vite env and align with backend /api prefix
const REST_API_BASE_URL = `${import.meta.env.VITE_REST_URL}/api`;

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
  };
};

// Helper function to handle API responses
const handleResponse = async (response: Response) => {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ message: 'Network error' }));
    throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
  }
  return response.json();
};

// Authentication API
export const restApi = {
  // Auth endpoints
  async login(input: LoginInput): Promise<AuthPayload> {
    const response = await fetch(`${REST_API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return handleResponse(response);
  },

  async register(input: RegisterInput): Promise<AuthPayload> {
    const response = await fetch(`${REST_API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return handleResponse(response);
  },

  // Posts endpoints
  async getPosts(): Promise<Post[]> {
    const response = await fetch(`${REST_API_BASE_URL}/posts`, {
      headers: getAuthHeaders(),
    });
    const data = await handleResponse(response);
    const list = Array.isArray(data) ? data : (data.posts ?? []);
    // Normalize to frontend Post type
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return list.map((raw: any) => ({
      id: String(raw.id),
      title: raw.title,
      content: raw.content,
      slug: raw.slug ?? '',
      excerpt: raw.excerpt ?? raw.description ?? '',
      description: raw.description ?? raw.excerpt ?? '',
      published: Boolean(raw.published),
      createdAt: raw.created_at ?? raw.createdAt ?? '',
      updatedAt: raw.updated_at ?? raw.updatedAt ?? '',
      author: raw.author ? {
        id: String(raw.author.id),
        name: raw.author.name,
        email: raw.author.email ?? '',
        createdAt: raw.author.created_at ?? raw.author.createdAt ?? '',
      } : {
        id: '', name: '', email: '', createdAt: ''
      },
      // REST may return single category; wrap into categories[]
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      categories: Array.isArray(raw.categories) ? raw.categories.map((c: any) => ({
        id: String(c.id),
        name: c.name,
        slug: c.slug ?? '',
        createdAt: c.created_at ?? c.createdAt ?? ''
      })) : (raw.category ? [{
        id: String(raw.category.id),
        name: raw.category.name,
        slug: raw.category.slug ?? '',
        createdAt: raw.category.created_at ?? raw.category.createdAt ?? ''
      }] : []),
      // Keep optional single category for backward compatibility
      category: raw.category ? {
        id: String(raw.category.id),
        name: raw.category.name,
        slug: raw.category.slug ?? '',
        createdAt: raw.category.created_at ?? raw.category.createdAt ?? ''
      } : undefined,
    }));
  },

  async getPost(slug: string): Promise<Post> {
    // Align with backend route that returns { post: ... }
    const response = await fetch(`${REST_API_BASE_URL}/posts/slug/${slug}`, {
      headers: getAuthHeaders(),
    });
    const data = await handleResponse(response);
    const raw = (data.post ?? data);
    return {
      id: String(raw.id),
      title: raw.title,
      content: raw.content,
      slug: raw.slug ?? '',
      excerpt: raw.excerpt ?? raw.description ?? '',
      description: raw.description ?? raw.excerpt ?? '',
      published: Boolean(raw.published),
      createdAt: raw.created_at ?? raw.createdAt ?? '',
      updatedAt: raw.updated_at ?? raw.updatedAt ?? '',
      author: raw.author ? {
        id: String(raw.author.id),
        name: raw.author.name,
        email: raw.author.email ?? '',
        createdAt: raw.author.created_at ?? raw.author.createdAt ?? '',
      } : {
        id: '', name: '', email: '', createdAt: ''
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      categories: Array.isArray(raw.categories) ? raw.categories.map((c: any) => ({
        id: String(c.id),
        name: c.name,
        slug: c.slug ?? '',
        createdAt: c.created_at ?? c.createdAt ?? ''
      })) : (raw.category ? [{
        id: String(raw.category.id),
        name: raw.category.name,
        slug: raw.category.slug ?? '',
        createdAt: raw.category.created_at ?? raw.category.createdAt ?? ''
      }] : []),
      category: raw.category ? {
        id: String(raw.category.id),
        name: raw.category.name,
        slug: raw.category.slug ?? '',
        createdAt: raw.category.created_at ?? raw.category.createdAt ?? ''
      } : undefined,
    };
  },

  async createPost(input: CreatePostInput): Promise<Post> {
    const response = await fetch(`${REST_API_BASE_URL}/posts`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(input),
    });
    return handleResponse(response);
  },

  async updatePost(input: UpdatePostInput): Promise<Post> {
    const { id, ...updateData } = input;
    const response = await fetch(`${REST_API_BASE_URL}/posts/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(updateData),
    });
    return handleResponse(response);
  },

  async deletePost(id: string): Promise<{ success: boolean }> {
    const response = await fetch(`${REST_API_BASE_URL}/posts/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },

  // Authors endpoints
  async getAuthors(): Promise<Author[]> {
    const response = await fetch(`${REST_API_BASE_URL}/authors`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },

  async getAuthor(id: string): Promise<Author> {
    const response = await fetch(`${REST_API_BASE_URL}/authors/${id}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },

  // Categories endpoints
  async getCategories(): Promise<Category[]> {
    const response = await fetch(`${REST_API_BASE_URL}/categories`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },

  async getCategory(id: string): Promise<Category> {
    const response = await fetch(`${REST_API_BASE_URL}/categories/${id}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },

  async createCategory(input: { name: string; description?: string }): Promise<Category> {
    const response = await fetch(`${REST_API_BASE_URL}/categories`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(input),
    });
    return handleResponse(response);
  },

  async updateCategory(id: string, input: { name?: string; description?: string }): Promise<Category> {
    const response = await fetch(`${REST_API_BASE_URL}/categories/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(input),
    });
    return handleResponse(response);
  },

  async deleteCategory(id: string): Promise<{ success: boolean }> {
    const response = await fetch(`${REST_API_BASE_URL}/categories/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },
};