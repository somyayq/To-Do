import { Box } from "lucide-react";

export default function StatusHeader() {
  return (
    <header className="auth-topbar">
      <div className="brand-group">
        <Box size={24} className="brand-icon" />
        <span className="brand">TASK_OS</span>
      </div>
      <span>YOUR PERSONAL COMMAND CENTER</span>
    </header>
  );
}
