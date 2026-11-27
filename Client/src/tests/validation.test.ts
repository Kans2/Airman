// ============================================================
// Tests: Validation, Progress Calculations, Plan Validation
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  validatePlanInput,
  isInputValid,
  validatePlan,
  calculateProgress,
} from '../utils/validation';
import type { PlanInput, StudyPlan, StudySession } from '../types';

describe('validatePlanInput', () => {
  it('returns errors for completely empty input', () => {
    const errors = validatePlanInput({});
    expect(errors.examDate).toBeDefined();
    expect(errors.dailyMinutes).toBeDefined();
    expect(errors.subjects).toBeDefined();
  });

  it('rejects a past exam date (before demo date 2026-12-07)', () => {
    const errors = validatePlanInput({
      examDate: '2026-12-01',
      dailyMinutes: 60,
      subjects: ['Mathematics'],
    });
    expect(errors.examDate).toContain('after today');
  });

  it('rejects exam date equal to demo date (today)', () => {
    const errors = validatePlanInput({
      examDate: '2026-12-07',
      dailyMinutes: 60,
      subjects: ['Mathematics'],
    });
    expect(errors.examDate).toContain('after today');
  });

  it('accepts a future exam date', () => {
    const errors = validatePlanInput({
      examDate: '2026-12-15',
      dailyMinutes: 60,
      subjects: ['Mathematics'],
    });
    expect(errors.examDate).toBeUndefined();
  });

  it('rejects daily minutes below 30', () => {
    const errors = validatePlanInput({
      examDate: '2026-12-15',
      dailyMinutes: 15,
      subjects: ['Mathematics'],
    });
    expect(errors.dailyMinutes).toContain('between 30 and 240');
  });

  it('rejects daily minutes above 240', () => {
    const errors = validatePlanInput({
      examDate: '2026-12-15',
      dailyMinutes: 300,
      subjects: ['Mathematics'],
    });
    expect(errors.dailyMinutes).toContain('between 30 and 240');
  });

  it('rejects daily minutes not in 15-min increments', () => {
    const errors = validatePlanInput({
      examDate: '2026-12-15',
      dailyMinutes: 50,
      subjects: ['Mathematics'],
    });
    expect(errors.dailyMinutes).toContain('15-minute increments');
  });

  it('rejects empty subjects array', () => {
    const errors = validatePlanInput({
      examDate: '2026-12-15',
      dailyMinutes: 60,
      subjects: [],
    });
    expect(errors.subjects).toBeDefined();
    expect(errors.subjects).toContain('At least one subject');
  });

  it('returns no errors for fully valid input', () => {
    const errors = validatePlanInput({
      examDate: '2026-12-15',
      dailyMinutes: 60,
      subjects: ['Mathematics', 'Science'],
    });
    expect(Object.keys(errors)).toHaveLength(0);
  });
});

describe('isInputValid', () => {
  it('returns true for valid input', () => {
    expect(
      isInputValid({
        examDate: '2026-12-15',
        dailyMinutes: 60,
        subjects: ['Mathematics'],
        adjustWhenBehind: false,
      })
    ).toBe(true);
  });

  it('returns false for invalid input', () => {
    expect(isInputValid({})).toBe(false);
  });
});

describe('calculateProgress', () => {
  const makeSessions = (configs: { duration: number; completed: boolean }[]): StudySession[] =>
    configs.map((c, i) => ({
      id: `s-${i}`,
      planId: 'plan-1',
      subject: 'Mathematics',
      date: '2026-12-08',
      startTime: '2026-12-08T09:00:00+05:30',
      endTime: '2026-12-08T10:00:00+05:30',
      durationMinutes: c.duration,
      completed: c.completed,
      version: 1,
    }));

  it('calculates zero sessions correctly', () => {
    const progress = calculateProgress([]);
    expect(progress.totalSessions).toBe(0);
    expect(progress.completedSessions).toBe(0);
    expect(progress.plannedMinutes).toBe(0);
    expect(progress.completedMinutes).toBe(0);
    expect(progress.remainingMinutes).toBe(0);
  });

  it('calculates with no completed sessions', () => {
    const sessions = makeSessions([
      { duration: 30, completed: false },
      { duration: 45, completed: false },
    ]);
    const progress = calculateProgress(sessions);
    expect(progress.totalSessions).toBe(2);
    expect(progress.completedSessions).toBe(0);
    expect(progress.plannedMinutes).toBe(75);
    expect(progress.completedMinutes).toBe(0);
    expect(progress.remainingMinutes).toBe(75);
  });

  it('correctly counts completed=true sessions (adds contribution)', () => {
    const sessions = makeSessions([
      { duration: 30, completed: true },
      { duration: 45, completed: false },
      { duration: 60, completed: true },
    ]);
    const progress = calculateProgress(sessions);
    expect(progress.totalSessions).toBe(3);
    expect(progress.completedSessions).toBe(2);
    expect(progress.completedMinutes).toBe(90); // 30 + 60
    expect(progress.remainingMinutes).toBe(45);
  });

  it('correctly removes contribution when completed=false', () => {
    // Start with one completed, then mark it false
    const sessions = makeSessions([
      { duration: 60, completed: true },
      { duration: 30, completed: false },
    ]);
    const p1 = calculateProgress(sessions);
    expect(p1.completedMinutes).toBe(60);

    // Mark first as incomplete
    sessions[0].completed = false;
    const p2 = calculateProgress(sessions);
    expect(p2.completedMinutes).toBe(0);
    expect(p2.completedSessions).toBe(0);
  });

  it('distinguishes zero sessions, zero completed, and unavailable', () => {
    // Zero sessions
    const emptyProgress = calculateProgress([]);
    expect(emptyProgress.totalSessions).toBe(0);

    // Sessions exist but zero completed
    const noneComplete = calculateProgress(
      makeSessions([{ duration: 30, completed: false }])
    );
    expect(noneComplete.totalSessions).toBe(1);
    expect(noneComplete.completedSessions).toBe(0);
  });
});

describe('validatePlan', () => {
  const validInput: PlanInput = {
    examDate: '2026-12-15',
    dailyMinutes: 120,
    subjects: ['Mathematics'],
    adjustWhenBehind: false,
  };

  const makeValidPlan = (): StudyPlan => ({
    id: 'plan-1',
    operationId: 'op-1',
    input: validInput,
    sessions: [
      {
        id: 's-1',
        planId: 'plan-1',
        subject: 'Mathematics',
        date: '2026-12-08',
        startTime: '2026-12-08T09:00:00+05:30',
        endTime: '2026-12-08T10:00:00+05:30',
        durationMinutes: 60,
        completed: false,
        version: 1,
      },
    ],
    createdAt: new Date().toISOString(),
    totalPlannedMinutes: 60,
  });

  it('accepts a valid plan', () => {
    expect(validatePlan(makeValidPlan(), validInput)).toBeNull();
  });

  it('rejects plan with empty ID', () => {
    const plan = makeValidPlan();
    plan.id = '';
    expect(validatePlan(plan, validInput)).toContain('missing or invalid plan ID');
  });

  it('rejects duplicate session IDs', () => {
    const plan = makeValidPlan();
    plan.sessions.push({
      ...plan.sessions[0],
      startTime: '2026-12-08T11:00:00+05:30',
      endTime: '2026-12-08T12:00:00+05:30',
    });
    expect(validatePlan(plan, validInput)).toContain('duplicate session ID');
  });

  it('rejects sessions with invalid timestamps', () => {
    const plan = makeValidPlan();
    plan.sessions[0].startTime = 'invalid-timestamp';
    expect(validatePlan(plan, validInput)).toContain('invalid timestamps');
  });

  it('rejects overlapping sessions', () => {
    const plan = makeValidPlan();
    plan.sessions.push({
      id: 's-2',
      planId: 'plan-1',
      subject: 'Science',
      date: '2026-12-08',
      startTime: '2026-12-08T09:30:00+05:30', // overlaps with s-1
      endTime: '2026-12-08T10:30:00+05:30',
      durationMinutes: 60,
      completed: false,
      version: 1,
    });
    expect(validatePlan(plan, validInput)).toContain('overlap');
  });

  it('rejects plan exceeding daily capacity', () => {
    const plan = makeValidPlan();
    plan.sessions[0].durationMinutes = 180; // exceeds 120 min cap
    plan.sessions[0].endTime = '2026-12-08T12:00:00+05:30';
    expect(validatePlan(plan, { ...validInput, dailyMinutes: 120 })).toContain(
      'exceeding capacity'
    );
  });
});
