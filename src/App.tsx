import { Navigate, Route, Routes } from 'react-router';
import { HomePage } from './pages/HomePage';
import { PoemImmersivePage } from './pages/PoemImmersivePage';
import { PoetTimelinePage } from './pages/PoetTimelinePage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/poet/:poetId" element={<PoetTimelinePage />}>
        <Route path="poem/:poemId" element={<PoemImmersivePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
