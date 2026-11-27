import { useContext } from 'react';
import { ScenarioContext } from './scenarioContextDef';

export function useScenario() {
  return useContext(ScenarioContext);
}
