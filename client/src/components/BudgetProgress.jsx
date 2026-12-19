function BudgetProgress({ budget, showOkMessage = false }) {
  if (!budget || !budget.hasBudget) {
    return null;
  }

  const { percentage, status } = budget;
  const fillWidth = Math.min(percentage, 100);

  // White text when the bar covers the middle, dark text otherwise
  const labelClass =
    percentage >= 50 && status !== 'warning'
      ? 'progress-label progress-label-light'
      : 'progress-label';

  return (
    <div>
      <div
        className="progress-track"
        role="progressbar"
        aria-valuenow={fillWidth}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={`progress-fill progress-${status}`} style={{ width: `${fillWidth}%` }} />
        <span className={labelClass}>{percentage}%</span>
      </div>

      {status === 'warning' && (
        <div className="alert alert-warning budget-alert">
          Warning: You have used {percentage}% of your monthly budget
        </div>
      )}

      {status === 'exceeded' && (
        <div className="alert alert-error budget-alert">
          <strong>Alert: Budget Exceeded!</strong> You have spent more than your monthly budget
        </div>
      )}

      {status === 'safe' && showOkMessage && (
        <p className="budget-ok">You are within your budget. Keep it up!</p>
      )}
    </div>
  );
}

export default BudgetProgress;