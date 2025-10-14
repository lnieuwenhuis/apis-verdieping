// RPC API service functions using Hono client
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
const RPC_BASE_URL = `${import.meta.env.VITE_RPC_URL}/api`;

// Helper function to get auth headers
const getAuthHeaders = (): Record<string, string> => {
  // Unify token key across implementations
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Helper function to make RPC requests
const rpcRequest = async (endpoint: string, options: RequestInit = {}): Promise<Response> => {
  const url = `${RPC_BASE_URL}${endpoint}`;
  const authHeaders = getAuthHeaders();
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...authHeaders,
    ...(options.headers as Record<string, string> || {}),
  };
  
  const response = await fetch(url, {
    ...options,
    headers,
  });
  return response;
};

// Helper function to handle API responses
const handleRpcResponse = async (response: Response) => {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ message: 'Network error' }));
    throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
  }
  return response.json();
};

// Authentication API
export const rpcLogin = async (input: LoginInput): Promise<AuthPayload> => {
  const response = await rpcRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return handleRpcResponse(response);
};

export const rpcRegister = async (input: RegisterInput): Promise<AuthPayload> => {
  const response = await rpcRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return handleRpcResponse(response);
};

// Posts API
export const rpcGetPosts = async (): Promise<Post[]> => {
  const response = await rpcRequest('/posts');
  const data = await handleRpcResponse(response);
  const list = Array.isArray(data) ? data : (data.posts ?? []);
  // Normalize to frontend Post type
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return list.map((raw: any) => ({
    id: String(raw.id),
    title: raw.title,
    content: raw.content,
    slug: raw.slug ?? '',
    description: raw.description ?? raw.excerpt ?? '',
    excerpt: raw.excerpt ?? raw.description ?? '',
    published: Boolean(raw.published),
    createdAt: raw.created_at ?? raw.createdAt ?? '',
    updatedAt: raw.updated_at ?? raw.updatedAt ?? '',
    author: raw.author ? {
      id: String(raw.author.id),
      name: raw.author.name,
      email: raw.author.email ?? '',
      createdAt: raw.author.created_at ?? raw.author.createdAt ?? ''
    } : { id: '', name: '', email: '', createdAt: '' },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    categories: Array.isArray(raw.categories) ? raw.categories.map((c: any) => ({
      id: String(c.id),
      name: c.name,
      slug: c.slug ?? '',
      createdAt: c.created_at ?? c.createdAt ?? ''
    })) : [],
    category: undefined,
  }));
};

export const rpcGetPost = async (slug: string): Promise<Post> => {
  // Align with backend route that returns the post object
  const response = await rpcRequest(`/postBySlug/${slug}`);
  const data = await handleRpcResponse(response);
  const raw = (data.post ?? data);
  return {
    id: String(raw.id),
    title: raw.title,
    content: raw.content,
    slug: raw.slug ?? '',
    description: raw.description ?? raw.excerpt ?? '',
    excerpt: raw.excerpt ?? raw.description ?? '',
    published: Boolean(raw.published),
    createdAt: raw.created_at ?? raw.createdAt ?? '',
    updatedAt: raw.updated_at ?? raw.updatedAt ?? '',
    author: raw.author ? {
      id: String(raw.author.id),
      name: raw.author.name,
      email: raw.author.email ?? '',
      createdAt: raw.author.created_at ?? raw.author.createdAt ?? ''
    } : { id: '', name: '', email: '', createdAt: '' },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    categories: Array.isArray(raw.categories) ? raw.categories.map((c: any) => ({
      id: String(c.id),
      name: c.name,
      slug: c.slug ?? '',
      createdAt: c.created_at ?? c.createdAt ?? ''
    })) : [],
    category: undefined,
  };
};

export const rpcCreatePost = async (input: CreatePostInput): Promise<Post> => {
  const response = await rpcRequest('/posts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return handleRpcResponse(response);
};

export const rpcUpdatePost = async (input: UpdatePostInput): Promise<Post> => {
  const response = await rpcRequest(`/posts/${input.id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return handleRpcResponse(response);
};

export const rpcDeletePost = async (id: string): Promise<{ success: boolean }> => {
  const response = await rpcRequest(`/posts/${id}`, {
    method: 'DELETE',
  });
  return handleRpcResponse(response);
};

// Authors API
export const rpcGetAuthors = async (): Promise<Author[]> => {
  const response = await rpcRequest('/authors');
  return handleRpcResponse(response);
};

export const rpcGetAuthor = async (id: string): Promise<Author> => {
  const response = await rpcRequest(`/authors/${id}`);
  return handleRpcResponse(response);
};

export const rpcCreateAuthor = async (input: { name: string; email: string; bio?: string; role: string }): Promise<Author> => {
  const response = await rpcRequest('/authors', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return handleRpcResponse(response);
};

export const rpcUpdateAuthor = async (id: string, input: { name?: string; email?: string; bio?: string; role?: string }): Promise<Author> => {
  const response = await rpcRequest(`/authors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return handleRpcResponse(response);
};

export const rpcDeleteAuthor = async (id: string): Promise<{ success: boolean }> => {
  const response = await rpcRequest(`/authors/${id}`, {
    method: 'DELETE',
  });
  return handleRpcResponse(response);
};

// Categories API
export const rpcGetCategories = async (): Promise<Category[]> => {
  const response = await rpcRequest('/categories');
  return handleRpcResponse(response);
};

export const rpcGetCategory = async (id: string): Promise<Category> => {
  const response = await rpcRequest(`/categories/${id}`);
  return handleRpcResponse(response);
};

export const rpcCreateCategory = async (input: { name: string; description?: string }): Promise<Category> => {
  const response = await rpcRequest('/categories', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return handleRpcResponse(response);
};

export const rpcUpdateCategory = async (id: string, input: { name?: string; description?: string }): Promise<Category> => {
  const response = await rpcRequest(`/categories/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return handleRpcResponse(response);
};

export const rpcDeleteCategory = async (id: string): Promise<{ success: boolean }> => {
  const response = await rpcRequest(`/categories/${id}`, {
    method: 'DELETE',
  });
  return handleRpcResponse(response);
};