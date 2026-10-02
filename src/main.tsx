import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ApolloClient, ApolloLink, HttpLink, InMemoryCache, Observable } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { ChakraProvider } from '@chakra-ui/react';
import { system } from '@chakra-ui/react/preset';
import { invoke } from '@tauri-apps/api/core';
import { type ExecutionResult } from 'graphql';
import { useThemeStore } from '@/store/themeStore.ts';
import App from './App.tsx';
import './styles/normalize.css';
import './index.css';
import './styles/fonts.css';
import { isTauri } from './common/tauri.ts';

const theme = useThemeStore.getState().theme;
document.documentElement.dataset.theme = theme;

// Explicitly type the Observable output with FetchResult
const tauriLink = new ApolloLink((operation) => {
  return new Observable<ExecutionResult>((observer) => {
    invoke<ExecutionResult>('graphql', {
      query: operation.query.loc?.source.body,
      variables: operation.variables,
    })
      .then((result) => {
        observer.next(result);
        observer.complete();
      })
      .catch((err) => observer.error(err));
  });
});

const pokeAPILink = new HttpLink({ uri: 'https://graphql.pokeapi.co/v1beta2' });
const apolloLink = isTauri ? tauriLink : pokeAPILink;

const apolloClient = new ApolloClient({
  link: ApolloLink.from([apolloLink]),
  cache: new InMemoryCache(),
});

const root = createRoot(document.getElementById('root')!);

root.render(
  <StrictMode>
    <ApolloProvider client={apolloClient}>
      <ChakraProvider value={system}>
        <App />
      </ChakraProvider>
    </ApolloProvider>
  </StrictMode>,
);
