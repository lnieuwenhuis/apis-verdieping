import React from 'react';
import { useApi } from '../hooks/useApi';

export const ApiToggle: React.FC = () => {
  const { apiMode, toggleApiMode } = useApi();

  return (
    <div className="flex items-center space-x-3">
      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
        API Mode:
      </span>
      <div className="flex items-center bg-gray-200 dark:bg-gray-700 rounded-lg p-1">
        <button
          onClick={() => apiMode !== 'graphql' && toggleApiMode()}
          className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
            apiMode === 'graphql' 
              ? 'bg-blue-600 text-white shadow-sm' 
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
          }`}
          aria-pressed={apiMode === 'graphql'}
        >
          GraphQL
        </button>
        <button
          onClick={() => apiMode !== 'rest' && toggleApiMode()}
          className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
            apiMode === 'rest' 
              ? 'bg-blue-600 text-white shadow-sm' 
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
          }`}
          aria-pressed={apiMode === 'rest'}
        >
          REST
        </button>
        <button
          onClick={() => apiMode !== 'rpc' && toggleApiMode()}
          className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
            apiMode === 'rpc' 
              ? 'bg-blue-600 text-white shadow-sm' 
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
          }`}
          aria-pressed={apiMode === 'rpc'}
        >
          RPC
        </button>
      </div>
    </div>
  );
};