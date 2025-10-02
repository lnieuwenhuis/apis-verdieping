import React, { useState } from 'react';
import type { ReactNode } from 'react';
import type { ApiMode } from '../types/api';
import { ApiContext } from '../contexts/ApiContext';

interface ApiProviderProps {
  children: ReactNode;
}

export const ApiProvider: React.FC<ApiProviderProps> = ({ children }) => {
  const [apiMode, setApiMode] = useState<ApiMode>('graphql');

  const toggleApiMode = () => {
    setApiMode(prev => {
      if (prev === 'graphql') return 'rest';
      if (prev === 'rest') return 'rpc';
      return 'graphql';
    });
  };

  return (
    <ApiContext.Provider value={{ apiMode, setApiMode, toggleApiMode }}>
      {children}
    </ApiContext.Provider>
  );
};