import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { ApiError, login } from "../api/client";
import { useSignedIn } from "../auth/session";
import { Logo } from "../ui/Logo";

function loginErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
  switch (error.status) {
    case 0:
      return error.message;
    case 401:
      return "Wrong username or password.";
    case 403:
      return "This account is blocked. Please contact the administrator.";
    case 429:
      return "Too many failed attempts. Login is locked for 15 minutes, even with the right password. Please try again later.";
    default:
      return error.status >= 500 ? "The server is not responding. Please try again later." : error.message;
  }
}

export function LoginPage() {
  const signedIn = useSignedIn();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (signedIn && !busy) return <Navigate to={from} replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(loginErrorText(err));
      setBusy(false);
    } finally {
      setPassword("");
    }
  }

  return (
    <main className="login">
      <section className="login-brand">
        <Logo tone="light" size={64} />
        <div>
          <h1 className="login-title">
            Teach English with <span>Headway</span>
          </h1>
          <p className="login-lead">Books, audio, video, answers and lesson plans for your classroom screen.</p>
        </div>
        <p className="login-foot">For MySchool teachers</p>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={handleSubmit}>
          <div>
            <h2>Teacher login</h2>
            <p className="muted">Use the account your administrator gave you.</p>
          </div>
          <label>
            Username
            <input
              name="username"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? "Logging in…" : "Log in"}
          </button>
        </form>
      </section>
    </main>
  );
}
