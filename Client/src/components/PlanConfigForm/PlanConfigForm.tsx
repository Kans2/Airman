// ============================================================
// PlanConfigForm – Configuration area for study plan inputs
// ============================================================

import { useId, useState } from 'react';
import type { PlanInput, Subject } from '../../types';
import { ALL_SUBJECTS } from '../../types';
import { formatDate, formatMinutes } from '../../utils/dateUtils';
import { isInputValid, validatePlanInput } from '../../utils/validation';

interface PlanConfigFormProps {
  input: PlanInput;
  onExamDateChange: (date: string) => void;
  onDailyMinutesChange: (minutes: number) => void;
  onSubjectsChange: (subjects: Subject[]) => void;
  onAdjustToggle: (adjust: boolean) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  retryCountdown: number;
  hasUnsyncedChanges?: boolean;
}

export function PlanConfigForm({
  input,
  onExamDateChange,
  onDailyMinutesChange,
  onSubjectsChange,
  onAdjustToggle,
  onGenerate,
  isGenerating,
  retryCountdown,
  hasUnsyncedChanges = false,
}: PlanConfigFormProps) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const errors = validatePlanInput(input);
  const formValid = isInputValid(input);
  const idPrefix = useId();

  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleSubjectToggle = (subject: Subject) => {
    setTouched((prev) => ({ ...prev, subjects: true }));
    const current = input.subjects;
    if (current.includes(subject)) {
      onSubjectsChange(current.filter((s) => s !== subject));
    } else {
      onSubjectsChange([...current, subject]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      examDate: true,
      dailyMinutes: true,
      subjects: true,
    });
    if (formValid && !isGenerating && retryCountdown === 0) {
      onGenerate();
    }
  };

  const minuteOptions: number[] = [];
  for (let m = 30; m <= 240; m += 15) {
    minuteOptions.push(m);
  }

  return (
    <form
      className="config-form"
      onSubmit={handleSubmit}
      noValidate
      aria-label="Study plan configuration"
    >
      <div className="config-form__header">
        <h2 className="config-form__title">Configure Your Study Plan</h2>
        {hasUnsyncedChanges && (
          <span className="config-form__unsynced-badge" role="status">
            Unsynced edits
          </span>
        )}
      </div>

      {/* Exam Date */}
      <div className="config-form__field">
        <label htmlFor={`${idPrefix}-exam-date`} className="config-form__label">
          Exam Date{' '}
          <span className="config-form__required" aria-hidden="true">
            *
          </span>
        </label>
        <input
          id={`${idPrefix}-exam-date`}
          type="date"
          value={input.examDate}
          onChange={(e) => {
            setTouched((prev) => ({ ...prev, examDate: true }));
            onExamDateChange(e.target.value);
          }}
          onBlur={() => handleBlur('examDate')}
          className={`config-form__input ${
            touched.examDate && errors.examDate ? 'config-form__input--error' : ''
          }`}
          aria-invalid={touched.examDate && !!errors.examDate}
          aria-describedby={
            touched.examDate && errors.examDate
              ? `${idPrefix}-exam-date-error`
              : `${idPrefix}-exam-date-hint`
          }
          min="2026-12-08"
          required
        />
        <p id={`${idPrefix}-exam-date-hint`} className="config-form__hint">
          Demo date is 7 Dec 2026 (Asia/Kolkata). Choose 8 Dec 2026 or later.
        </p>
        {touched.examDate && errors.examDate && (
          <p id={`${idPrefix}-exam-date-error`} className="config-form__error" role="alert">
            {errors.examDate}
          </p>
        )}
      </div>

      {/* Daily Minutes */}
      <div className="config-form__field">
        <label htmlFor={`${idPrefix}-daily-minutes`} className="config-form__label">
          Daily Study Time{' '}
          <span className="config-form__required" aria-hidden="true">
            *
          </span>
        </label>
        <select
          id={`${idPrefix}-daily-minutes`}
          value={input.dailyMinutes}
          onChange={(e) => {
            setTouched((prev) => ({ ...prev, dailyMinutes: true }));
            onDailyMinutesChange(Number(e.target.value));
          }}
          onBlur={() => handleBlur('dailyMinutes')}
          className={`config-form__select ${
            touched.dailyMinutes && errors.dailyMinutes ? 'config-form__input--error' : ''
          }`}
          aria-invalid={touched.dailyMinutes && !!errors.dailyMinutes}
          aria-describedby={
            touched.dailyMinutes && errors.dailyMinutes
              ? `${idPrefix}-daily-minutes-error`
              : undefined
          }
          required
        >
          {minuteOptions.map((m) => (
            <option key={m} value={m}>
              {formatMinutes(m)} ({m} min/day)
            </option>
          ))}
        </select>
        {touched.dailyMinutes && errors.dailyMinutes && (
          <p id={`${idPrefix}-daily-minutes-error`} className="config-form__error" role="alert">
            {errors.dailyMinutes}
          </p>
        )}
      </div>

      {/* Subjects */}
      <fieldset
        className="config-form__fieldset"
        aria-describedby={
          touched.subjects && errors.subjects ? `${idPrefix}-subjects-error` : undefined
        }
      >
        <legend className="config-form__label">
          Subjects{' '}
          <span className="config-form__required" aria-hidden="true">
            *
          </span>
        </legend>
        <div className="config-form__subjects">
          {ALL_SUBJECTS.map((subject) => (
            <label key={subject} className="config-form__subject-label">
              <input
                type="checkbox"
                checked={input.subjects.includes(subject)}
                onChange={() => handleSubjectToggle(subject)}
                className="config-form__checkbox"
              />
              <span
                className={`config-form__subject-chip ${
                  input.subjects.includes(subject) ? 'config-form__subject-chip--active' : ''
                }`}
              >
                {subject}
              </span>
            </label>
          ))}
        </div>
        {touched.subjects && errors.subjects && (
          <p id={`${idPrefix}-subjects-error`} className="config-form__error" role="alert">
            {errors.subjects}
          </p>
        )}
      </fieldset>

      {/* Adjust toggle */}
      <div className="config-form__field config-form__toggle-field">
        <div className="config-form__toggle-row">
          <div className="config-form__toggle-text">
            <span id={`${idPrefix}-adjust-label`} className="config-form__toggle-title">
              Adjust future sessions when I fall behind
            </span>
            <p id={`${idPrefix}-adjust-desc`} className="config-form__toggle-desc">
              {input.adjustWhenBehind
                ? 'On: Reserves a 15m daily catch-up buffer on early days and expands later sessions to full capacity.'
                : 'Off: Uses a fixed daily schedule across all planned study days.'}
            </p>
          </div>
          <button
            type="button"
            id={`${idPrefix}-adjust`}
            role="switch"
            aria-checked={input.adjustWhenBehind}
            aria-labelledby={`${idPrefix}-adjust-label`}
            aria-describedby={`${idPrefix}-adjust-desc`}
            onClick={() => onAdjustToggle(!input.adjustWhenBehind)}
            className={`config-form__switch ${
              input.adjustWhenBehind ? 'config-form__switch--on' : ''
            }`}
          >
            <span className="config-form__switch-thumb" />
          </button>
        </div>
      </div>

      {/* Live input readiness summary */}
      <div className="config-form__summary" aria-live="polite">
        {formValid ? (
          <p className="config-form__summary-ready">
            Ready: Exam on <strong>{formatDate(input.examDate)}</strong> ·{' '}
            <strong>{formatMinutes(input.dailyMinutes)}/day</strong> ·{' '}
            <strong>{input.subjects.length}</strong> subject
            {input.subjects.length === 1 ? '' : 's'} ·{' '}
            {input.adjustWhenBehind ? 'Adaptive catch-up' : 'Fixed schedule'}
          </p>
        ) : (
          <p className="config-form__summary-pending">
            Complete required fields (future exam date and at least 1 subject) to generate a plan.
          </p>
        )}
      </div>

      {/* Generate button */}
      <button
        type="submit"
        className="config-form__generate-btn"
        disabled={!formValid || isGenerating || retryCountdown > 0}
        aria-busy={isGenerating}
      >
        {isGenerating ? (
          <>
            <span className="config-form__spinner" aria-hidden="true" />
            Generating Plan…
          </>
        ) : retryCountdown > 0 ? (
          `Wait ${retryCountdown}s to Generate`
        ) : hasUnsyncedChanges ? (
          'Regenerate Study Plan'
        ) : (
          'Generate Study Plan'
        )}
      </button>
    </form>
  );
}
