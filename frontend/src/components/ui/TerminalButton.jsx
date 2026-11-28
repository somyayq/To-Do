import { ArrowRight, Loader2 } from "lucide-react";
import { useRef } from "react";
import useGlassReflection from "./useGlassReflection";

export default function TerminalButton({
  children,
  disabled,
  loading,
  ...props
}) {
  const buttonRef = useRef(null);
  useGlassReflection(buttonRef);
  return (
    <button
      {...props}
      ref={buttonRef}
      type="submit"
      disabled={disabled || loading}
      className="primary-button auth-submit"
    >
      <span>{children}</span>
      {loading ? (
        <Loader2 size={18} className="spin" />
      ) : (
        <ArrowRight size={18} />
      )}
    </button>
  );
}
