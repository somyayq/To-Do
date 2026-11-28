import { LocateFixed, X } from "lucide-react";

function showControl(event) {
  const scope = event.currentTarget.closest("dialog") ??
    event.currentTarget.closest(".app-shell");
  const target = Array.from(scope?.querySelectorAll("[data-guide-target]") ?? [])
    .find((control) => control.getClientRects().length);
  const field = target?.querySelector("input") ?? target;
  field?.focus();
}

export default function WorkspaceTour({
  step,
  number,
  total,
  inFocus = false,
  canFocus,
  taskExample,
  displayName,
  onOpenTemplates,
  onOpenProfile,
  onSkip,
  onDismiss,
}) {
  let instruction;
  if (inFocus) {
    instruction = canFocus
      ? "Choose a length and start the timer. A silent pop-up appears when it ends."
      : "Add a task to try Focus.";
  } else if (step === "task") {
    instruction = (
      <>
        {displayName ? `${displayName}, try` : "Try"} “{taskExample}.” Click Add task
        or press Enter.{" "}
        <button type="button" className="tour-link" onClick={onOpenTemplates}>Browse templates</button>
      </>
    );
  } else if (step === "details") {
    instruction = "Open Schedule & task details to add a due date, reminder, or subtasks.";
  } else if (step === "views") {
    instruction = (
      <>
        <button type="button" className="tour-link" onClick={onOpenProfile}>Open your profile</button>
        {" "}to pin sections or hide the quote. Then switch to All Tasks.
      </>
    );
  } else {
    instruction = "Open Focus mode to start a session.";
  }

  return (
    <aside className="workspace-tour" aria-label="Workspace guide">
      <div className="tour-message" role="status">
        <div className="tour-label">
          Guide {number}/{total}
        </div>
        <p id="workspace-guide-instruction">
          {instruction}
        </p>
      </div>
      <div className="tour-actions">
        {(!inFocus || canFocus) && (
          <button type="button" className="tour-jump" onClick={showControl}>
            <LocateFixed size={13} aria-hidden="true" /> Show me
          </button>
        )}
        <button type="button" className="text-button" onClick={onSkip}>
          {number === total ? "Finish" : "Skip"}
        </button>
        {number !== total && (
          <button type="button" className="icon-button" aria-label="End guide" onClick={onDismiss}>
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </aside>
  );
}
