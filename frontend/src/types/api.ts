export type ApiMode = 'graphql' | 'rest' | 'rpc';

export interface ApiContextType {
  apiMode: ApiMode;
  setApiMode: (mode: ApiMode) => void;
  toggleApiMode: () => void;
}