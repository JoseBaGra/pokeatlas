import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ChakraProvider } from '@chakra-ui/react';
import { system } from '@chakra-ui/react/preset';
import './index.css';
import App from './App.tsx';
import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { useThemeStore } from './store/themeStore.ts';

const pokeAPILink = new HttpLink({ uri: `https://graphql.pokeapi.co/v1beta2` });

const client = new ApolloClient({
  link: pokeAPILink,
  cache: new InMemoryCache(),
});

const theme = useThemeStore.getState().theme;
document.documentElement.dataset.theme = theme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApolloProvider client={client}>
      <ChakraProvider value={system}>
        <App />
      </ChakraProvider>
    </ApolloProvider>
  </StrictMode>
);
