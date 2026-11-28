import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Box, Fingerprint, KeyRound, Mail, ShieldPlus } from "lucide-react";
import TerminalInput from "../ui/TerminalInput";
import TerminalButton from "../ui/TerminalButton";
import StatusHeader from "./StatusHeader";
import SystemFooter from "./SystemFooter";
import GlassCard from "./GlassCard";
import SeasonalBackground from "./SeasonalBackground";
import { api, errorMessage } from "../../lib/api";
import { preferenceTokenKey } from "../../lib/accountPreferenceStore";

export default function AuthPage({ register = false }) {
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();
  const Emblem = register ? ShieldPlus : Box;

  function clearError(field) {
    setErrors((previous) => ({ ...previous, [field]: "" }));
    setMessage("");
  }

  async function submit(event) {
    event.preventDefault();
    if (loading) return;
    const nextErrors = {};
    if (!handle.trim()) nextErrors.handle = "Enter your identity handle.";
    if (register && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      nextErrors.email = "Enter a valid email address.";
    if (!password) nextErrors.password = "Enter your password.";
    else if (register && password.length < 8)
      nextErrors.password = "Use at least 8 characters for your password.";
    setErrors(nextErrors);
    setMessage("");
    if (Object.keys(nextErrors).length) {
      document.getElementById(`auth-${Object.keys(nextErrors)[0]}`)?.focus();
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post(register ? "/signup" : "/login", {
        identity_handle: handle.trim(),
        access_key_hash: password,
        ...(register ? { email: email.trim() } : {}),
      });
      if (register) {
        setSuccess(data.message || "Account created. Your workspace is ready.");
      } else {
        localStorage.setItem("agent_id", data.user._id);
        const tokenKey = preferenceTokenKey(data.user._id);
        if (data.preferenceToken) localStorage.setItem(tokenKey, data.preferenceToken);
        else localStorage.removeItem(tokenKey);
        localStorage.setItem(
          "agent_handle",
          data.user.identity_handle || handle.trim(),
        );
        localStorage.setItem("node_id", data.user.node_id || "NODE-UNKNOWN");
        navigate("/dashboard", { replace: true });
      }
    } catch (error) {
      setMessage(
        errorMessage(
          error,
          "Couldn’t connect to Task OS. Check your connection and try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`auth-shell ${register ? "auth-signup" : "auth-login"}`}>
      <StatusHeader />
      <SeasonalBackground />
      <main className="auth-main">
        <GlassCard>
          <header>
            <div className="auth-emblem">
              <Emblem size={28} strokeWidth={1.5} />
            </div>
            <div className="eyebrow">
              {register ? "CREATE YOUR IDENTITY" : "WELCOME TO YOUR WORKSPACE"}
            </div>
            <h1>
              {register ? "A fresh start awaits." : "Welcome back, agent."}
            </h1>
            <p>
              {register
                ? "Less mental clutter. More room for what matters."
                : "Sign in, find your focus, and make today count."}
            </p>
          </header>
          {success ? (
            <div className="auth-success" role="status">
              <p>{success}</p>
              <Link to="/">Continue to sign in ?</Link>
            </div>
          ) : (
            <form
              className="auth-form"
              onSubmit={submit}
              noValidate
              aria-busy={loading}
            >
              <TerminalInput
                id="auth-handle"
                label="Identity handle"
                name="username"
                icon={Fingerprint}
                autoComplete="username"
                placeholder="Your handle"
                value={handle}
                onChange={(event) => {
                  setHandle(event.target.value);
                  clearError("handle");
                }}
                disabled={loading}
                required
                error={errors.handle}
              />
              {register && (
                <TerminalInput
                  id="auth-email"
                  label="Email address"
                  name="email"
                  type="email"
                  icon={Mail}
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    clearError("email");
                  }}
                  disabled={loading}
                  required
                  error={errors.email}
                />
              )}
              <TerminalInput
                id="auth-password"
                label="Access key / password"
                name="password"
                icon={KeyRound}
                autoComplete={register ? "new-password" : "current-password"}
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearError("password");
                }}
                disabled={loading}
                required
                error={errors.password}
                hint={register ? "Use at least 8 characters." : undefined}
                onIconClick={() => setShowPassword((value) => !value)}
              />
              {message && (
                <div className="error-panel" role="alert">
                  {message}
                </div>
              )}
              <TerminalButton loading={loading}>
                {loading
                  ? register
                    ? "Creating account…"
                    : "Signing in…"
                  : register
                    ? "Create account"
                    : "Enter workspace"}
              </TerminalButton>
            </form>
          )}
          <p className="auth-switch">
            {register ? "Already have an identity?" : "New to Task OS?"}{" "}
            {loading ? (
              <span>{register ? "Sign in" : "Create an account"}</span>
            ) : (
              <Link to={register ? "/" : "/register"}>
                {register ? "Sign in" : "Create an account"}
              </Link>
            )}
          </p>
        </GlassCard>
      </main>
      <SystemFooter />
    </div>
  );
}
