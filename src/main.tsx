import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const isPreview = import.meta.env.VITE_VERCEL_ENV === "preview" ||
  window.location.hostname.startsWith("financeironew-git-dev-");

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isPreview && (
      <div role="note" className="sticky top-0 z-40 bg-amber-300 px-3 py-2 text-center text-xs text-amber-950 lg:ml-64">
        <strong>AMBIENTE DE TESTES</strong> · Alterações nos dados também afetam a produção.
      </div>
    )}
    <App />
  </StrictMode>
);
