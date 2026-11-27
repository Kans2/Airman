// ============================================================
// ScenarioSelector – Dev-only panel to reproduce every state
// ============================================================

import { useState } from 'react';
import { SCENARIOS } from '../../types';
import { useScenario } from '../../context/useScenario';

export function ScenarioSelector() {
  const {
    generationScenario,
    completionScenario,
    setGenerationScenario,
    setCompletionScenarioState,
  } = useScenario();
  const [expanded, setExpanded] = useState(true);

  return (
    <aside
      className="scenario-selector"
      aria-label="Developer scenario simulator — not part of learner UI"
    >
      <div className="scenario-selector__header">
        <div className="scenario-selector__title-row">
          <span className="scenario-selector__badge">DEV ONLY</span>
          <span className="scenario-selector__title">Reviewer Scenario Simulator</span>
        </div>
        <button
          type="button"
          className="scenario-selector__toggle"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          {expanded ? 'Hide dev tools' : 'Show dev tools'}
        </button>
      </div>

      {expanded && (
        <>
          <div className="scenario-selector__body">
            <div className="scenario-selector__group">
              <label htmlFor="gen-scenario" className="scenario-selector__label">
                Plan Generation Scenario
              </label>
              <select
                id="gen-scenario"
                value={generationScenario}
                onChange={(e) =>
                  setGenerationScenario(e.target.value as typeof generationScenario)
                }
                className="scenario-selector__select"
              >
                {SCENARIOS.filter((s) => s.name !== 'completion-fail').map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="scenario-selector__group">
              <label htmlFor="comp-scenario" className="scenario-selector__label">
                Session Completion Scenario
              </label>
              <select
                id="comp-scenario"
                value={completionScenario}
                onChange={(e) =>
                  setCompletionScenarioState(e.target.value as typeof completionScenario)
                }
                className="scenario-selector__select"
              >
                <option value="success">Success</option>
                <option value="completion-fail">Completion Save Fails</option>
                <option value="network-error">Offline / Network Error</option>
                <option value="rate-limited-429">Rate Limited (429)</option>
              </select>
            </div>
          </div>
          <p className="scenario-selector__note">
            Reviewer fixture control only — excluded from learner-facing production builds.
          </p>
        </>
      )}
    </aside>
  );
}
