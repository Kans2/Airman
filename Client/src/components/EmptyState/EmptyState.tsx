// ============================================================
// EmptyState – Shown on first visit when no plan exists
// ============================================================

export function EmptyState() {
  return (
    <div className="empty-state" role="status">
      <div className="empty-state__icon" aria-hidden="true">📚</div>
      <h3 className="empty-state__title">Welcome to BIKI Study Planner</h3>
      <p className="empty-state__desc">
        Plan your study sessions with smart scheduling. Set your exam date,
        choose your subjects, and generate a personalized study plan.
      </p>
      <div className="empty-state__steps">
        <div className="empty-state__step">
          <span className="empty-state__step-num">1</span>
          <span>Set your exam date</span>
        </div>
        <div className="empty-state__step">
          <span className="empty-state__step-num">2</span>
          <span>Choose daily study time</span>
        </div>
        <div className="empty-state__step">
          <span className="empty-state__step-num">3</span>
          <span>Select your subjects</span>
        </div>
        <div className="empty-state__step">
          <span className="empty-state__step-num">4</span>
          <span>Generate your plan!</span>
        </div>
      </div>
      <p className="empty-state__hint">
        ← Configure your plan in the panel on the left to get started.
      </p>
    </div>
  );
}
