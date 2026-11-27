// ============================================================
// App – Root component with providers
// ============================================================

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { StudyPlanner } from './components/StudyPlanner';
import { ScenarioProvider } from './context/ScenarioContext';
import './styles/global.css';

function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ScenarioProvider>
        <StudyPlanner />
      </ScenarioProvider>
    </QueryClientProvider>
  );
}

export default App;
