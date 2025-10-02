import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { gql } from '@apollo/client';
import { useApi } from './useApi';
import { restApi } from '../services/restApi';
import * as rpcApi from '../services/rpcApi';
import type { 
  Post, 
  Author, 
  Category, 
  AuthPayload, 
  LoginInput, 
  RegisterInput, 
  CreatePostInput
} from '../types';

// GraphQL queries
const GET_POSTS = gql`
  query GetPosts {
    posts {
      id
      title
      content
      slug
      published
      createdAt
      author {
        id
        name
      }
      categories {
        id
        name
      }
    }
  }
`;

const GET_POST = gql`
  query GetPost($slug: String!) {
    post(slug: $slug) {
      id
      title
      content
      slug
      published
      createdAt
      updatedAt
      author {
        id
        name
        email
      }
      categories {
        id
        name
      }
    }
  }
`;

const GET_AUTHORS = gql`
  query GetAuthors {
    authors {
      id
      name
      email
      bio
      role
      createdAt
    }
  }
`;

const GET_CATEGORIES = gql`
  query GetCategories {
    categories {
      id
      name
      description
      createdAt
    }
  }
`;

const LOGIN_MUTATION = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      token
      author {
        id
        name
        email
      }
    }
  }
`;

const REGISTER_MUTATION = gql`
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      token
      author {
        id
        name
        email
      }
    }
  }
`;

const CREATE_POST_MUTATION = gql`
  mutation CreatePost($input: CreatePostInput!) {
    createPost(input: $input) {
      id
      title
      content
      slug
      published
      createdAt
      author {
        id
        name
      }
      categories {
        id
        name
      }
    }
  }
`;

// Custom hooks for data fetching
export const usePosts = () => {
  const { apiMode } = useApi();
  const [restData, setRestData] = useState<{ data: Post[] | null; loading: boolean; error: string | null }>({
    data: null,
    loading: false,
    error: null,
  });

  // GraphQL query
  const graphqlQuery = useQuery<{ posts: Post[] }>(GET_POSTS, {
    skip: apiMode !== 'graphql',
  });

  // REST/RPC API call
  useEffect(() => {
    if (apiMode === 'rest' || apiMode === 'rpc') {
      setRestData({ data: null, loading: true, error: null });
      const apiCall = apiMode === 'rest' ? restApi.getPosts : rpcApi.rpcGetPosts;
      apiCall()
        .then(data => setRestData({ data, loading: false, error: null }))
        .catch(error => setRestData({ data: null, loading: false, error: error.message }));
    }
  }, [apiMode]);

  if (apiMode === 'graphql') {
    return {
      data: graphqlQuery.data?.posts || null,
      loading: graphqlQuery.loading,
      error: graphqlQuery.error?.message || null,
      refetch: graphqlQuery.refetch,
    };
  }

  return {
    data: restData.data,
    loading: restData.loading,
    error: restData.error,
    refetch: () => {
      setRestData({ data: null, loading: true, error: null });
      const apiCall = apiMode === 'rest' ? restApi.getPosts : rpcApi.rpcGetPosts;
      apiCall()
        .then(data => setRestData({ data, loading: false, error: null }))
        .catch(error => setRestData({ data: null, loading: false, error: error.message }));
    },
  };
};

export const usePost = (slug: string) => {
  const { apiMode } = useApi();
  const [restData, setRestData] = useState<{ data: Post | null; loading: boolean; error: string | null }>({
    data: null,
    loading: false,
    error: null,
  });

  // GraphQL query
  const graphqlQuery = useQuery<{ post: Post }>(GET_POST, {
    variables: { slug },
    skip: apiMode !== 'graphql',
  });

  // REST/RPC API call
  useEffect(() => {
    if ((apiMode === 'rest' || apiMode === 'rpc') && slug) {
      setRestData({ data: null, loading: true, error: null });
      const apiCall = apiMode === 'rest' ? restApi.getPost : rpcApi.rpcGetPost;
      apiCall(slug)
        .then(data => setRestData({ data, loading: false, error: null }))
        .catch(error => setRestData({ data: null, loading: false, error: error.message }));
    }
  }, [apiMode, slug]);

  if (apiMode === 'graphql') {
    return {
      data: graphqlQuery.data?.post || null,
      loading: graphqlQuery.loading,
      error: graphqlQuery.error?.message || null,
      refetch: graphqlQuery.refetch,
    };
  }

  return {
    data: restData.data,
    loading: restData.loading,
    error: restData.error,
    refetch: () => {
      if (slug) {
        setRestData({ data: null, loading: true, error: null });
        const apiCall = apiMode === 'rest' ? restApi.getPost : rpcApi.rpcGetPost;
        apiCall(slug)
          .then(data => setRestData({ data, loading: false, error: null }))
          .catch(error => setRestData({ data: null, loading: false, error: error.message }));
      }
    },
  };
};

export const useAuthors = () => {
  const { apiMode } = useApi();
  const [restData, setRestData] = useState<{ data: Author[] | null; loading: boolean; error: string | null }>({
    data: null,
    loading: false,
    error: null,
  });

  // GraphQL query
  const graphqlQuery = useQuery<{ authors: Author[] }>(GET_AUTHORS, {
    skip: apiMode !== 'graphql',
  });

  // REST/RPC API call
  useEffect(() => {
    if (apiMode === 'rest' || apiMode === 'rpc') {
      setRestData({ data: null, loading: true, error: null });
      const apiCall = apiMode === 'rest' ? restApi.getAuthors : rpcApi.rpcGetAuthors;
      apiCall()
        .then(data => setRestData({ data, loading: false, error: null }))
        .catch(error => setRestData({ data: null, loading: false, error: error.message }));
    }
  }, [apiMode]);

  if (apiMode === 'graphql') {
    return {
      data: graphqlQuery.data?.authors || null,
      loading: graphqlQuery.loading,
      error: graphqlQuery.error?.message || null,
      refetch: graphqlQuery.refetch,
    };
  }

  return {
    data: restData.data,
    loading: restData.loading,
    error: restData.error,
    refetch: () => {
      setRestData({ data: null, loading: true, error: null });
      const apiCall = apiMode === 'rest' ? restApi.getAuthors : rpcApi.rpcGetAuthors;
      apiCall()
        .then(data => setRestData({ data, loading: false, error: null }))
        .catch(error => setRestData({ data: null, loading: false, error: error.message }));
    },
  };
};

export const useCategories = () => {
  const { apiMode } = useApi();
  const [restData, setRestData] = useState<{ data: Category[] | null; loading: boolean; error: string | null }>({
    data: null,
    loading: false,
    error: null,
  });

  // GraphQL query
  const graphqlQuery = useQuery<{ categories: Category[] }>(GET_CATEGORIES, {
    skip: apiMode !== 'graphql',
  });

  // REST/RPC API call
  useEffect(() => {
    if (apiMode === 'rest' || apiMode === 'rpc') {
      setRestData({ data: null, loading: true, error: null });
      const apiCall = apiMode === 'rest' ? restApi.getCategories : rpcApi.rpcGetCategories;
      apiCall()
        .then(data => setRestData({ data, loading: false, error: null }))
        .catch(error => setRestData({ data: null, loading: false, error: error.message }));
    }
  }, [apiMode]);

  if (apiMode === 'graphql') {
    return {
      data: graphqlQuery.data?.categories || null,
      loading: graphqlQuery.loading,
      error: graphqlQuery.error?.message || null,
      refetch: graphqlQuery.refetch,
    };
  }

  return {
    data: restData.data,
    loading: restData.loading,
    error: restData.error,
    refetch: () => {
      setRestData({ data: null, loading: true, error: null });
      const apiCall = apiMode === 'rest' ? restApi.getCategories : rpcApi.rpcGetCategories;
      apiCall()
        .then(data => setRestData({ data, loading: false, error: null }))
        .catch(error => setRestData({ data: null, loading: false, error: error.message }));
    },
  };
};

// Authentication hooks
export const useLogin = () => {
  const { apiMode } = useApi();
  const [graphqlLogin] = useMutation<{ login: AuthPayload }>(LOGIN_MUTATION);
  const [loading, setLoading] = useState(false);

  const login = async (input: LoginInput): Promise<AuthPayload> => {
    setLoading(true);
    try {
      if (apiMode === 'graphql') {
        const { data } = await graphqlLogin({ variables: { input } });
        if (!data?.login) throw new Error('Login failed');
        // Persist token for all API modes
        localStorage.setItem('authToken', data.login.token);
        return data.login;
      } else if (apiMode === 'rest') {
        const payload = await restApi.login(input);
        localStorage.setItem('authToken', payload.token);
        return payload;
      } else {
        const payload = await rpcApi.rpcLogin(input);
        localStorage.setItem('authToken', payload.token);
        return payload;
      }
    } finally {
      setLoading(false);
    }
  };

  return { login, loading };
};

export const useRegister = () => {
  const { apiMode } = useApi();
  const [graphqlRegister] = useMutation<{ register: AuthPayload }>(REGISTER_MUTATION);
  const [loading, setLoading] = useState(false);

  const register = async (input: RegisterInput): Promise<AuthPayload> => {
    setLoading(true);
    try {
      if (apiMode === 'graphql') {
        const { data } = await graphqlRegister({ variables: { input } });
        if (!data?.register) throw new Error('Registration failed');
        localStorage.setItem('authToken', data.register.token);
        return data.register;
      } else if (apiMode === 'rest') {
        const payload = await restApi.register(input);
        localStorage.setItem('authToken', payload.token);
        return payload;
      } else {
        const payload = await rpcApi.rpcRegister(input);
        localStorage.setItem('authToken', payload.token);
        return payload;
      }
    } finally {
      setLoading(false);
    }
  };

  return { register, loading };
};

export const useCreatePost = () => {
  const { apiMode } = useApi();
  const [graphqlCreatePost] = useMutation<{ createPost: Post }>(CREATE_POST_MUTATION);
  const [loading, setLoading] = useState(false);

  const createPost = async (input: CreatePostInput): Promise<Post> => {
    setLoading(true);
    try {
      if (apiMode === 'graphql') {
        const { data } = await graphqlCreatePost({ variables: { input } });
        if (!data?.createPost) throw new Error('Post creation failed');
        return data.createPost;
      } else if (apiMode === 'rest') {
        return await restApi.createPost(input);
      } else {
        return await rpcApi.rpcCreatePost(input);
      }
    } finally {
      setLoading(false);
    }
  };

  return { createPost, loading };
};