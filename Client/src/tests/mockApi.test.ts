// ============================================================
// Tests: Mock API – generation, completion, failure, recovery
// ============================================================

import { beforeEach, describe, expect, it } from 'vitest';
import {
  ApiError,
  ConflictError,
  generatePlan,
  getPlan,
  resetMockState,
  setCompletionScenario,
  setScenario,
  setSessionCompletion,
} from '../api/mockApi';
import type { PlanInput } from '../types';
import { validatePlan } from '../utils/validation';

const validInput: PlanInput = {
  examDate: '2026-12-15',
  dailyMinutes: 120,
  subjects: ['Mathematics', 'Science'],
  adjustWhenBehind: false,
};

beforeEach(() => {
  localStorage.clear();
  resetMockState();
  setScenario('success');
  setCompletionScenario('success');
});

describe('generatePlan', () => {
  it('generates a valid plan starting the day after demo date (2026-12-08 IST)', async () => {
    const response = await generatePlan({
      input: validInput,
      operationId: 'op-1',
    });
    expect(response.plan).toBeDefined();
    expect(response.plan.sessions.length).toBeGreaterThan(0);
    expect(response.plan.sessions.length).toBeLessThanOrEqual(12);
    expect(response.plan.sessions[0].date).toBe('2026-12-08');

    const validationError = validatePlan(response.plan, validInput);
    expect(validationError).toBeNull();
  });

  it('retrieves a stored plan via getPlan', async () => {
    const { plan } = await generatePlan({
      input: validInput,
      operationId: 'op-get-1',
    });
    const fetched = await getPlan(plan.id);
    expect(fetched.plan.id).toBe(plan.id);
  });

  it('returns empty sessions for empty-plan scenario', async () => {
    setScenario('empty-plan');
    const response = await generatePlan({
      input: validInput,
      operationId: 'op-empty',
    });
    expect(response.plan.sessions).toHaveLength(0);
  });

  it('throws ApiError for network-error scenario', async () => {
    setScenario('network-error');
    await expect(
      generatePlan({ input: validInput, operationId: 'op-net' })
    ).rejects.toThrow(ApiError);
  });

  it('throws ApiError with status 429 for rate-limited scenario', async () => {
    setScenario('rate-limited-429');
    try {
      await generatePlan({ input: validInput, operationId: 'op-429' });
      expect.fail('Should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).status).toBe(429);
      expect((e as ApiError).retryAfter).toBeDefined();
    }
  });

  it('throws ConflictError for conflict scenario', async () => {
    setScenario('conflict');
    await expect(
      generatePlan({ input: validInput, operationId: 'op-conflict-scenario' })
    ).rejects.toThrow(ConflictError);
  });

  it('reconciles a lost response when retried with the same operationId', async () => {
    setScenario('lost-response');
    await expect(
      generatePlan({ input: validInput, operationId: 'op-lost-1' })
    ).rejects.toThrow(ApiError);

    const reconciled = await generatePlan({ input: validInput, operationId: 'op-lost-1' });
    expect(reconciled.plan.sessions.length).toBeGreaterThan(0);
  });

  it('returns malformed data for malformed-response scenario', async () => {
    setScenario('malformed-response');
    const response = await generatePlan({
      input: validInput,
      operationId: 'op-malformed',
    });
    const error = validatePlan(response.plan, validInput);
    expect(error).not.toBeNull();
  });

  it('returns over-capacity data for over-capacity scenario', async () => {
    setScenario('over-capacity');
    const response = await generatePlan({
      input: validInput,
      operationId: 'op-overcap',
    });
    const error = validatePlan(response.plan, validInput);
    expect(error).toContain('exceeding capacity');
  });

  it('replays the same result for same operationId + payload', async () => {
    const r1 = await generatePlan({ input: validInput, operationId: 'op-idempotent' });
    const r2 = await generatePlan({ input: validInput, operationId: 'op-idempotent' });
    expect(r1.plan.id).toBe(r2.plan.id);
  });

  it('throws conflict for same operationId with different payload', async () => {
    await generatePlan({ input: validInput, operationId: 'op-conflict' });
    await expect(
      generatePlan({
        input: { ...validInput, dailyMinutes: 180 },
        operationId: 'op-conflict',
      })
    ).rejects.toThrow('Operation ID reused with different payload');
  });

  it('produces observably different valid plans when adjustWhenBehind toggle changes (even and odd capacities)', async () => {
    for (const dailyMinutes of [60, 105, 120]) {
      const fixedInput = { ...validInput, dailyMinutes, adjustWhenBehind: false };
      const adaptiveInput = { ...validInput, dailyMinutes, adjustWhenBehind: true };

      const rFixed = await generatePlan({
        input: fixedInput,
        operationId: `op-fixed-${dailyMinutes}`,
      });
      const rAdaptive = await generatePlan({
        input: adaptiveInput,
        operationId: `op-adaptive-${dailyMinutes}`,
      });

      expect(validatePlan(rFixed.plan, fixedInput)).toBeNull();
      expect(validatePlan(rAdaptive.plan, adaptiveInput)).toBeNull();

      const totalFixed = rFixed.plan.sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
      const totalAdaptive = rAdaptive.plan.sessions.reduce((sum, s) => sum + s.durationMinutes, 0);

      expect(totalAdaptive).not.toBe(totalFixed);
      expect(rAdaptive.plan.scheduleSummary).toContain('Adaptive catch-up');
    }
  });
});

describe('setSessionCompletion', () => {
  it('marks a session as complete and increments version', async () => {
    const { plan } = await generatePlan({
      input: validInput,
      operationId: 'op-comp-1',
    });
    const session = plan.sessions[0];
    const originalVersion = session.version;

    const result = await setSessionCompletion({
      sessionId: session.id,
      completed: true,
      expectedVersion: originalVersion,
      operationId: 'comp-op-1',
    });

    expect(result.session.completed).toBe(true);
    expect(result.session.version).toBe(originalVersion + 1);
  });

  it('allows reversing completion (completed=false)', async () => {
    const { plan } = await generatePlan({
      input: validInput,
      operationId: 'op-comp-2',
    });
    const session = plan.sessions[0];

    const r1 = await setSessionCompletion({
      sessionId: session.id,
      completed: true,
      expectedVersion: session.version,
      operationId: 'comp-op-2',
    });

    const r2 = await setSessionCompletion({
      sessionId: r1.session.id,
      completed: false,
      expectedVersion: r1.session.version,
      operationId: 'comp-op-3',
    });

    expect(r2.session.completed).toBe(false);
    expect(r2.session.version).toBe(r1.session.version + 1);
  });

  it('throws ApiError when completion-fail scenario is active', async () => {
    const { plan } = await generatePlan({
      input: validInput,
      operationId: 'op-comp-fail',
    });
    setCompletionScenario('completion-fail');

    await expect(
      setSessionCompletion({
        sessionId: plan.sessions[0].id,
        completed: true,
        expectedVersion: plan.sessions[0].version,
        operationId: 'comp-op-fail',
      })
    ).rejects.toThrow(ApiError);
  });
});
