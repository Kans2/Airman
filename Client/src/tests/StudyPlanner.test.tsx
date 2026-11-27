// ============================================================
// UI & Integration Tests: Positive Path, Validation, Rollback,
// Late Generation Cancellation, Invalid Payloads, Retry & Reload
// ============================================================

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetMockState, setCompletionScenario, setScenario } from '../api/mockApi';
import App from '../App';
import { PLAN_INPUT_KEY, PLAN_STORAGE_KEY } from '../hooks/useStudyPlanner';

function getGenerateButton() {
  return screen.getByRole('button', { name: /generate study plan|regenerate study plan/i });
}

beforeEach(() => {
  localStorage.clear();
  resetMockState();
  setScenario('success');
  setCompletionScenario('success');
  vi.useRealTimers();
});

describe('BIKI Study Planner Integration', () => {
  it('completes positive end-to-end flow: empty state -> valid inputs -> plan -> completion toggles -> dialog focus return', async () => {
    const user = userEvent.setup();
    render(<App />);

    // First visit empty state
    expect(screen.getByText(/Welcome to BIKI Study Planner/i)).toBeInTheDocument();
    const generateBtn = getGenerateButton();
    expect(generateBtn).toBeDisabled();

    // Fill valid inputs (after demo date 2026-12-07)
    const dateInput = screen.getByLabelText(/Exam Date/i);
    fireEvent.change(dateInput, { target: { value: '2026-12-10' } });

    const minutesSelect = screen.getByLabelText(/Daily Study Time/i);
    await user.selectOptions(minutesSelect, '120');

    await user.click(screen.getByLabelText('Mathematics'));
    await user.click(screen.getByLabelText('Science'));

    // Summary reflects selected inputs and Generate is enabled
    expect(screen.getByText(/Ready: Exam on/i)).toBeInTheDocument();
    expect(generateBtn).toBeEnabled();

    await user.click(generateBtn);

    // Loading state
    expect(screen.getByText(/Generating your study plan/i)).toBeInTheDocument();

    // Wait for plan to render with IST times and 8 Dec 2026 start date
    await waitFor(() => {
      expect(screen.getByText('Your Study Plan')).toBeInTheDocument();
    });
    expect(screen.getAllByText(/IST/).length).toBeGreaterThan(0);
    expect(screen.getByText(/8 Dec 2026/i)).toBeInTheDocument();

    // Verify canonical progress starts at 0 completed
    expect(screen.getByText('0% complete')).toBeInTheDocument();

    // Toggle first session complete -> increases completed count & minutes
    const checkboxes = screen.getAllByRole('checkbox', { name: /Mark .* session/i });
    await user.click(checkboxes[0]);

    await waitFor(() => {
      expect(screen.queryByText('0% complete')).not.toBeInTheDocument();
      expect(screen.getByText('✓ Completed')).toBeInTheDocument();
    });

    // Reverse completion -> removes contribution once
    await user.click(checkboxes[0]);
    await waitFor(() => {
      expect(screen.getByText('0% complete')).toBeInTheDocument();
    });

    // Accessible secondary dialog opens, closes on Escape, and returns focus
    const detailsBtn = screen.getByRole('button', { name: 'Plan Details' });
    await user.click(detailsBtn);
    expect(screen.getByRole('dialog', { name: /Plan Details/i })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(detailsBtn).toHaveFocus();
  });

  it('shows inline field errors for invalid form input without clearing valid inputs', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Select a subject first so we confirm other inputs are preserved
    await user.click(screen.getByLabelText('Mathematics'));

    // Enter today's demo date (2026-12-07) which is invalid
    const dateInput = screen.getByLabelText(/Exam Date/i);
    fireEvent.change(dateInput, { target: { value: '2026-12-07' } });
    fireEvent.blur(dateInput);

    expect(screen.getByText(/Exam date must be after today/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Mathematics')).toBeChecked();
    expect(getGenerateButton()).toBeDisabled();

    // Fix date, then uncheck Mathematics -> subject error appears while date stays intact
    fireEvent.change(dateInput, { target: { value: '2026-12-15' } });
    await user.click(screen.getByLabelText('Mathematics'));

    expect(screen.getByText(/At least one subject is required/i)).toBeInTheDocument();
    expect(dateInput).toHaveValue('2026-12-15');
    expect(getGenerateButton()).toBeDisabled();
  });

  it('reflects replanning toggle text and produces different scheduling outcomes', async () => {
    const user = userEvent.setup();
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Exam Date/i), { target: { value: '2026-12-10' } });
    await user.selectOptions(screen.getByLabelText(/Daily Study Time/i), '60');
    await user.click(screen.getByLabelText('Mathematics'));

    const toggle = screen.getByRole('switch', {
      name: /Adjust future sessions when I fall behind/i,
    });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText(/Uses a fixed daily schedule/i)).toBeInTheDocument();

    await user.click(getGenerateButton());
    await waitFor(() => expect(screen.getByText(/Fixed schedule mode/i)).toBeInTheDocument());

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/Reserves a 15m daily catch-up buffer/i)).toBeInTheDocument();

    await user.click(getGenerateButton());
    await waitFor(() => expect(screen.getByText(/Adaptive catch-up mode/i)).toBeInTheDocument());
  });

  it('rolls back completion on failure and keeps prior confirmed totals truthful', async () => {
    const user = userEvent.setup();
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Exam Date/i), { target: { value: '2026-12-10' } });
    await user.click(screen.getByLabelText('Mathematics'));
    await user.click(getGenerateButton());

    await waitFor(() => expect(screen.getByText('Your Study Plan')).toBeInTheDocument());
    expect(screen.getByText('0% complete')).toBeInTheDocument();

    // Inject completion failure
    await user.selectOptions(
      screen.getByLabelText(/Session Completion Scenario/i),
      'completion-fail'
    );

    const checkbox = screen.getAllByRole('checkbox', { name: /Mark .* session/i })[0];
    await user.click(checkbox);

    await waitFor(() => {
      expect(screen.getByText(/Save failed — tap to retry/i)).toBeInTheDocument();
    });

    // Confirmed state rolled back cleanly
    expect(checkbox).not.toBeChecked();
    expect(screen.getByText('0% complete')).toBeInTheDocument();
  });

  it('cancels/ignores late generation response when inputs change while request is in flight', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(
      screen.getByLabelText(/Plan Generation Scenario/i),
      'slow-response'
    );

    const dateInput = screen.getByLabelText(/Exam Date/i);
    fireEvent.change(dateInput, { target: { value: '2026-12-10' } });
    await user.click(screen.getByLabelText('Mathematics'));

    await user.click(getGenerateButton());
    expect(screen.getByText(/Generating your study plan/i)).toBeInTheDocument();

    // Change inputs while the 2.5s slow request is still running
    await user.click(screen.getByLabelText('Science'));

    expect(
      screen.getByText(/Inputs changed while generating — the previous request was cancelled/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Generating your study plan/i)).not.toBeInTheDocument();

    // Even after waiting past the 2.5s slow delay, the stale plan does NOT appear
    await act(async () => {
      await new Promise((r) => setTimeout(r, 2700));
    });
    expect(screen.queryByText('Your Study Plan')).not.toBeInTheDocument();
    expect(screen.getByText(/Welcome to BIKI Study Planner/i)).toBeInTheDocument();
  });

  it('rejects malformed and over-capacity responses while preserving the previous confirmed plan', async () => {
    const user = userEvent.setup();
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Exam Date/i), { target: { value: '2026-12-10' } });
    await user.click(screen.getByLabelText('Mathematics'));
    await user.click(getGenerateButton());

    await waitFor(() => expect(screen.getByText('Your Study Plan')).toBeInTheDocument());

    // Malformed 200 response
    await user.selectOptions(
      screen.getByLabelText(/Plan Generation Scenario/i),
      'malformed-response'
    );
    await user.click(getGenerateButton());

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Invalid plan/i);
    });
    // Previous confirmed plan preserved
    expect(screen.getByText('Your Study Plan')).toBeInTheDocument();

    // Over-capacity 200 response
    await user.selectOptions(
      screen.getByLabelText(/Plan Generation Scenario/i),
      'over-capacity'
    );
    await user.click(getGenerateButton());

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/exceeding capacity/i);
    });
    expect(screen.getByText('Your Study Plan')).toBeInTheDocument();
  });

  it('recovers from generation failure via Retry, stops after bounded retries, and reconciles lost response', async () => {
    const user = userEvent.setup();
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Exam Date/i), { target: { value: '2026-12-10' } });
    await user.click(screen.getByLabelText('Mathematics'));

    // 1) Failure + recovery path (503 -> Retry -> Success)
    await user.selectOptions(screen.getByLabelText(/Plan Generation Scenario/i), 'server-503');
    await user.click(getGenerateButton());

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/503/i);
    });

    await user.selectOptions(screen.getByLabelText(/Plan Generation Scenario/i), 'success');
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('Your Study Plan')).toBeInTheDocument();
    });

    // 2) Lost response reconciles using same operationId on Retry
    await user.selectOptions(screen.getByLabelText(/Plan Generation Scenario/i), 'lost-response');
    await user.click(getGenerateButton());

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Connection dropped/i);
    });
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByText('Your Study Plan')).toBeInTheDocument();
    });

    // 3) Bounded retry stops after 3 failed attempts
    await user.selectOptions(screen.getByLabelText(/Plan Generation Scenario/i), 'server-503');
    await user.click(getGenerateButton());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText(/Attempt 2 of 3/i)).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Retry limit reached/i })).toBeDisabled();
    });
  }, 15000);

  it('restores edited input and last confirmed plan on reload and labels unsynced edits', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    fireEvent.change(screen.getByLabelText(/Exam Date/i), { target: { value: '2026-12-10' } });
    await user.click(screen.getByLabelText('Mathematics'));
    await user.click(getGenerateButton());

    await waitFor(() => expect(screen.getByText('Your Study Plan')).toBeInTheDocument());

    // Edit inputs after plan was confirmed, without regenerating
    await user.click(screen.getByLabelText('History'));
    expect(screen.getByText('Unsynced edits')).toBeInTheDocument();

    // Simulate reload by unmounting and remounting
    unmount();
    expect(localStorage.getItem(PLAN_INPUT_KEY)).toBeTruthy();
    expect(localStorage.getItem(PLAN_STORAGE_KEY)).toBeTruthy();

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Your Study Plan')).toBeInTheDocument();
    });
    expect(screen.getByLabelText('History')).toBeChecked();
    expect(screen.getByText('Unsynced edits')).toBeInTheDocument();
    expect(screen.getByText('Unsynced form edits')).toBeInTheDocument();
  });

  it('respects 429 Retry-After cooldown and disables rapid retries until timer expires', async () => {
    const user = userEvent.setup();
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Exam Date/i), { target: { value: '2026-12-10' } });
    await user.click(screen.getByLabelText('Mathematics'));
    await user.selectOptions(
      screen.getByLabelText(/Plan Generation Scenario/i),
      'rate-limited-429'
    );

    await user.click(getGenerateButton());

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/429/i);
    });
    expect(screen.getByText(/Respecting Retry-After header/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Wait \ds$/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Wait \ds to Generate$/i })).toBeDisabled();
  });
});
