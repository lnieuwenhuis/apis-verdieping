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

const REST_API_BASE_URL = 'http://localhost:3002';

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
    return handleResponse(response);
  },

  async getPost(slug: string): Promise<Post> {
    const response = await fetch(`${REST_API_BASE_URL}/posts/${slug}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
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