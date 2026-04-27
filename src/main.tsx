import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ChakraProvider } from '@chakra-ui/react';
import { system } from '@chakra-ui/react/preset';
import './index.css';
import App from './App.tsx';
import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { useThemeStore } from '@/store/themeStore.ts';
import { buildApolloClient } from '@/common/apolloCache';

const pokeAPILink = new HttpLink({ uri: 'https://graphql.pokeapi.co/v1beta2' });

const theme = useThemeStore.getState().theme;
document.documentElement.dataset.theme = theme;

const root = createRoot(document.getElementById('root')!);

function renderApp(client: ApolloClient): void {
  root.render(
    <StrictMode>
      <ApolloProvider client={client}>
        <ChakraProvider value={system}>
          <App />
        </ChakraProvider>
      </ApolloProvider>
    </StrictMode>,
  );
}

try {
  const { client, persist } = await buildApolloClient({ link: pokeAPILink });
  window.addEventListener('beforeunload', () => persist.flush());
  renderApp(client);
} catch (err: unknown) {
  // Cache init failed — fall back to a plain in-memory client so the app still works.
  console.error('[ApolloCache] Failed to initialize persisted cache, falling back:', err);
  renderApp(new ApolloClient({ link: pokeAPILink, cache: new InMemoryCache() }));
}
