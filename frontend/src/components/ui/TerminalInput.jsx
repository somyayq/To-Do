import { useId } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function TerminalInput({
  label,
  icon: Icon,
  onIconClick,
  id,
  error,
  hint,
  ...props
}) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const descriptionId = `${fieldId}-description`;
  return (
    <div className="terminal-field">
      <label htmlFor={fieldId}>{label}</label>
      <div className="terminal-input-wrap">
        {Icon && <Icon size={17} aria-hidden="true" />}
        <input
          {...props}
          id={fieldId}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? descriptionId : undefined}
        />
        {onIconClick && (
          <button
            className="icon-button"
            type="button"
            onClick={onIconClick}
            disabled={props.disabled}
            aria-label={
              props.type === "password" ? "Show password" : "Hide password"
            }
            aria-pressed={props.type !== "password"}
          >
            {props.type === "password" ? (
              <Eye size={17} />
            ) : (
              <EyeOff size={17} />
            )}
          </button>
        )}
      </div>
      {(error || hint) && (
        <p id={descriptionId} className={error ? "field-error" : "field-hint"}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
