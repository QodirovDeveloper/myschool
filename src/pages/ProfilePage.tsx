import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, ApiError, changePassword } from "../api/client";
import { meKey, queryClient, useMe } from "../api/queries";
import type { Me } from "../api/types";
import { signOut } from "../auth/session";
import { dateText, ROLE_NAME } from "../format";
import { Icon } from "../ui/Icon";

const MIN_PASSWORD = 8;

/** `/profile`, for everyone: the account from GET /auth/me, change the name or the password, log out. */
export function ProfilePage() {
  const me = useMe();
  if (me.isPending) return <p className="muted">Loading…</p>;
  if (me.error) {
    return (
      <div className="error-box" role="alert">
        <p>Could not load your profile: {me.error.message}</p>
        <button type="button" className="btn" onClick={() => me.refetch()}>
          Try again
        </button>
      </div>
    );
  }
  return <Profile me={me.data} />;
}

function Profile({ me }: { me: Me }) {
  return (
    <div className="profile">
      <div className="level-head">
        <div>
          <p className="eyebrow">
            <span className="dot" />
            Profile
          </p>
          <h1>{me.full_name || me.username}</h1>
        </div>
        <button type="button" className="btn" onClick={() => void signOut()}>
          <Icon name="logout" size={18} />
          Log out
        </button>
      </div>

      <div className="profile-grid">
        <section className="panel profile-card" aria-labelledby="account-title">
          <h2 id="account-title">Your account</h2>
          <dl className="facts">
            <div>
              <dt>Username</dt>
              <dd>{me.username}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{ROLE_NAME[me.role] ?? me.role}</dd>
            </div>
            <div>
              <dt>Added</dt>
              <dd>{me.created_at ? dateText(me.created_at) : "—"}</dd>
            </div>
          </dl>
          <NameForm me={me} />
        </section>
        <PasswordForm />
      </div>
    </div>
  );
}

function NameForm({ me }: { me: Me }) {
  const [name, setName] = useState(me.full_name);
  const save = useMutation({
    mutationFn: (full_name: string) => api<Me>("/auth/me", { method: "PATCH", body: JSON.stringify({ full_name }) }),
    onSuccess: (updated) => queryClient.setQueryData(meKey, updated),
  });
  const trimmed = name.trim();
  const changed = trimmed !== me.full_name;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trimmed && changed) save.mutate(trimmed);
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <label>
        Full name
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            save.reset();
          }}
          autoComplete="off"
          maxLength={120}
        />
      </label>
      {save.error && (
        <p className="error" role="alert">
          Could not save the name: {save.error.message}
        </p>
      )}
      <div className="row-actions">
        <button type="submit" className="btn btn-primary" disabled={!trimmed || !changed || save.isPending}>
          {save.isPending ? "Saving…" : "Save name"}
        </button>
        {save.isSuccess && (
          <span className="saved" role="status">
            <Icon name="check" size={18} />
            Saved
          </span>
        )}
      </div>
    </form>
  );
}

function passwordErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
  if (error.status === 400) return "Current password is wrong.";
  if (error.status === 429) return "Too many attempts, try again later.";
  if (error.status === 0) return error.message;
  return error.status >= 500 ? "The server is not responding. Please try again later." : error.message;
}

/** New password: the server ends the other sessions and sends a new token pair (kept by changePassword). */
function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const change = useMutation({
    mutationFn: (body: { current: string; next: string }) => changePassword(body.current, body.next),
    onSuccess: () => {
      setCurrent("");
      setNext("");
      setRepeat("");
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 400) setCurrent("");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    change.reset();
    if (!current) return setProblem("Enter your current password.");
    if (next.length < MIN_PASSWORD) return setProblem(`New password: at least ${MIN_PASSWORD} characters.`);
    if (next !== repeat) return setProblem("The new passwords do not match.");
    setProblem(null);
    change.mutate({ current, next });
  }

  return (
    <section className="panel profile-card" aria-labelledby="password-title">
      <h2 id="password-title">Change password</h2>
      <form className="form-grid" onSubmit={handleSubmit}>
        <label>
          Current password
          <input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="off"
            required
          />
        </label>
        <label>
          <span>
            New password <span className="muted">(at least {MIN_PASSWORD} characters)</span>
          </span>
          <input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
            required
          />
        </label>
        <label>
          Repeat the new password
          <input
            type="password"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
            required
          />
        </label>
        <p className="muted account-hint">You stay logged in here; on other devices you will have to log in again.</p>
        {(problem || change.error) && (
          <p className="error" role="alert">
            {problem ?? passwordErrorText(change.error)}
          </p>
        )}
        {change.isSuccess && (
          <p className="success" role="status">
            Password changed. Other devices are logged out.
          </p>
        )}
        <div className="row-actions">
          <button type="submit" className="btn btn-primary" disabled={change.isPending}>
            {change.isPending ? "Saving…" : "Change password"}
          </button>
        </div>
      </form>
    </section>
  );
}
