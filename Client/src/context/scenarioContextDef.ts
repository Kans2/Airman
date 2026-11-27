import { createContext } from 'react';
import type { ScenarioName } from '../types';

export interface ScenarioContextType {
  generationScenario: ScenarioName;
  completionScenario: ScenarioName;
  setGenerationScenario: (s: ScenarioName) => void;
  setCompletionScenarioState: (s: ScenarioName) => void;
}

export const ScenarioContext = createContext<ScenarioContextType>({
  generationScenario: 'success',
  completionScenario: 'success',
  setGenerationScenario: () => {},
  setCompletionScenarioState: () => {},
});
