import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './clean.css';
import { App } from './App';
import { Crash } from './components/Crash';
import { StoreProvider } from './store';
import { UiProvider } from './ui';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
      <StoreProvider>
        <UiProvider>
          <App />
        </UiProvider>
      </StoreProvider>
    </Crash>
  </StrictMode>,
);
