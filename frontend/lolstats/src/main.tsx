import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router';
import './index.css';
import App from './App.tsx';
import ChampBuilder from './pages/ChampBuilder.tsx';
import Nav from './components/Nav.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <div className="min-h-dvh wide:h-dvh flex flex-col bg-gray-950">
        <Nav />
        <main className="flex-1 flex flex-col wide:min-h-0 wide:overflow-y-auto">
          <Routes>
            <Route index path="/" element={<App />} />
            <Route path="/champ-builder" element={<ChampBuilder />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  </StrictMode>,
)
