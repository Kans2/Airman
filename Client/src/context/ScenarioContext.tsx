import { useState, type ReactNode } from 'react';
import { setCompletionScenario, setScenario } from '../api/mockApi';
import type { ScenarioName } from '../types';
import { ScenarioContext } from './scenarioContextDef';

export function ScenarioProvider({ children }: { children: ReactNode }) {
  const [generationScenario, setGenScenario] = useState<ScenarioName>('success');
  const [compScenario, setCompScenario] = useState<ScenarioName>('success');

  const handleSetGeneration = (s: ScenarioName) => {
    setGenScenario(s);
    setScenario(s);
  };

  const handleSetCompletion = (s: ScenarioName) => {
    setCompScenario(s);
    setCompletionScenario(s);
  };

  return (
    <ScenarioContext.Provider
      value={{
        generationScenario,
        completionScenario: compScenario,
        setGenerationScenario: handleSetGeneration,
        setCompletionScenarioState: handleSetCompletion,
      }}
    >
      {children}
    </ScenarioContext.Provider>
  );
}
