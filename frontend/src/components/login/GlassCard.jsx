import { useRef } from "react";
import useGlassReflection from "../ui/useGlassReflection";

export default function GlassCard({ children }) {
  const cardRef = useRef(null);
  useGlassReflection(cardRef);

  return (
    <div className="glass-scene">
      <div className="auth-card" ref={cardRef}>{children}</div>
    </div>
  );
}
