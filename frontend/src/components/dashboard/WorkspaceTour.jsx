import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  LayoutList,
  ListPlus,
  Timer,
  WandSparkles,
} from "lucide-react";
import Modal from "../ui/Modal";

const steps = [
  {
    icon: ListPlus,
    destination: "task",
    action: "Go to task entry",
    title: "Add your first task",
    description: "Type something you want to get done in the task box at the bottom, then choose Add task.",
    tip: "Tasks added from My Day start with today’s date. Try a small, specific task like “Review tomorrow’s plan.”",
  },
  {
    icon: CalendarDays,
    destination: "schedule",
    action: "Open task details",
    title: "Plan it in smaller steps",
    description: "Open Schedule & task details to set a due date, add notes, or break the task into subtasks. Use the calendar to see what’s due on a particular day.",
    tip: "Add a due date to set a reminder or repeat a task. Reminders work while Task OS is open.",
  },
  {
    icon: LayoutList,
    destination: "views",
    action: "Go to All Tasks",
    title: "Find what needs attention",
    description: "Use My Day for tasks due today, All Tasks for every open task, and Important for starred tasks. Switch views using the sidebar or the navigation below the header on mobile.",
    tip: "Choose My order / Drag tasks in the sort menu to arrange tasks yourself. Use the move buttons if you prefer tapping or using the keyboard.",
  },
  {
    icon: Timer,
    destination: "focus",
    action: "Open Focus mode",
    title: "Focus on one task",
    description: "Select the timer icon on a task, choose a session length, and start the timer. You can close the focus window and reopen it from the timer in the bottom right.",
    tip: "When you mark a task complete, you can find it in Archived. Completing a repeating task schedules its next occurrence.",
  },
];

export default function WorkspaceTour({ initialStep, onDismiss, onExplore, canFocus }) {
  const [index, setIndex] = useState(() => steps[initialStep] ? initialStep : 0);
  const heading = useRef(null);
  const step = steps[index];
  const Icon = step.icon;
  const lastStep = index === steps.length - 1;
  const needsTask = step.destination === "focus" && !canFocus;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  return (
    <Modal title="Welcome to Task OS" onClose={onDismiss} className="workspace-tour">
      <div className="tour-progress">
        <span>Step {index + 1} of {steps.length}</span>
        <div className="tour-progress-track" aria-hidden="true">
          {steps.map(({ title }, stepIndex) => (
            <span key={title} className={stepIndex <= index ? "filled" : undefined} />
          ))}
        </div>
      </div>
      <div className="tour-step">
        <span className="tour-step-icon" aria-hidden="true"><Icon size={25} /></span>
        <div>
          <h3 ref={heading} tabIndex={-1} aria-description={`Step ${index + 1} of ${steps.length}`}>
            {step.title}
          </h3>
          <p>{step.description}</p>
        </div>
      </div>
      <div className="tour-tip">
        <WandSparkles size={17} aria-hidden="true" />
        <p><strong>Quick tip</strong> {step.tip}</p>
      </div>
      <div className="tour-actions">
        {!lastStep && (
          <button type="button" className="text-button" onClick={onDismiss}>
            Skip tour
          </button>
        )}
        <div className="tour-step-buttons">
          {index > 0 && (
            <button type="button" className="secondary-button" onClick={() => setIndex(index - 1)}>
              <ArrowLeft size={15} aria-hidden="true" /> Back
            </button>
          )}
          <button
            type="button"
            className="primary-button"
            onClick={lastStep ? onDismiss : () => setIndex(index + 1)}
          >
            {lastStep ? "Done" : "Next"}
            {!lastStep && <ArrowRight size={15} aria-hidden="true" />}
          </button>
        </div>
      </div>
      <div className="tour-explore">
        <button
          type="button"
          className="secondary-button"
          onClick={() => onExplore(
            needsTask ? "task" : step.destination,
            Math.min(index + 1, steps.length - 1),
          )}
        >
          {needsTask ? "Add a task to try Focus" : step.action}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
        <p>Use <strong>Guide</strong> in the navigation to continue.</p>
      </div>
    </Modal>
  );
}
