// Shared parts of the admin pages (Admins, Teachers / My teachers): account rows with their
// editor, the "add" form, list states and a small notice. API: /admin/users (docs/FRONTEND_TASKS_4.uz.md).
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import { api, ApiError } from "../api/client";
import { accountsKey, queryClient, useMe } from "../api/queries";
import type { Account, Me, Role } from "../api/types";
import { dateText } from "../format";
import { Icon } from "../ui/Icon";

// The API's rules (UserCreate in Swagger).
const USERNAME_RE = /^[A-Za-z0-9._-]{3,50}$/;
const MIN_PASSWORD = 8;
const MAX_NAME = 120;

function accountErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
  switch (error.status) {
    case 0:
      return error.message;
    case 403:
      return "You are not allowed to do this.";
    case 404:
      return "This account is gone or no longer yours. The list below is up to date now.";
    case 409:
      return "This username is already taken.";
    default:
      return error.status >= 500 ? "The server is not responding. Please try again later." : error.message;
  }
}

const refreshAccounts = () => queryClient.invalidateQueries({ queryKey: accountsKey });

/** 404: someone else deleted the account (or it moved to another admin): show the lists as they are now. */
const refreshIfGone = (error: Error) => {
  if (error instanceof ApiError && error.status === 404) void refreshAccounts();
};

export const displayName = (a: { full_name: string; username: string }): string => a.full_name || a.username;

export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The page's guard: the API refuses other roles too (403), this only says so instead of failing. */
export function ForRoles({ allow, denied, children }: { allow: Role[]; denied: string; children: (me: Me) => ReactNode }) {
  const me = useMe();
  if (me.isPending) return <p className="muted">Loading…</p>;
  if (me.error) return <p className="error-box">Could not check your account: {me.error.message}</p>;
  if (!allow.includes(me.data.role)) return <p className="error-box">{denied}</p>;
  return children(me.data);
}

export function AdminHead({ title, summary, children }: { title: string; summary?: string; children?: ReactNode }) {
  return (
    <div className="level-head">
      <div>
        <p className="eyebrow">
          <span className="dot" />
          Administration
        </p>
        <h1>{title}</h1>
        {summary && <p className="muted admin-summary">{summary}</p>}
      </div>
      {children}
    </div>
  );
}

/** "12 teachers · 2 blocked" */
export function countText(list: Account[] | undefined, word: string): string | undefined {
  if (!list) return undefined;
  const blocked = list.filter((a) => !a.is_active).length;
  return plural(list.length, word) + (blocked ? ` · ${blocked} blocked` : "");
}

type ListQuery = { error: Error | null; refetch: () => unknown };

/** What shows while a list is not there: the error with "Try again", or "Loading…". */
export function ListStatus({ query, what }: { query: ListQuery; what: string }) {
  if (!query.error) return <p className="muted">Loading {what}…</p>;
  return (
    <div className="error-box" role="alert">
      <p>
        Could not load the {what}: {accountErrorText(query.error)}
      </p>
      <button type="button" className="btn" onClick={() => query.refetch()}>
        Try again
      </button>
    </div>
  );
}

/** A short message at the bottom of the screen ("Saved", "Deleted"), gone after 5 s. */
export function useNotice(): [ReactNode, (text: string) => void] {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return;
    const id = setTimeout(() => setText(null), 5000);
    return () => clearTimeout(id);
  }, [text]);
  const node = (
    <div className="toast-region" role="status">
      {text && (
        <p className="toast">
          <Icon name="check" size={18} />
          {text}
        </p>
      )}
    </div>
  );
  return [node, setText];
}

/** New teacher or (superadmin only) new admin. */
export function AddAccountForm({ role, onDone }: { role: Account["role"]; onDone: (created: Account | null) => void }) {
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: (body: { username: string; full_name: string; password: string; role: Account["role"] }) =>
      api<Account>("/admin/users", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (account) => {
      void refreshAccounts();
      onDone(account);
    },
  });
  const word = role === "admin" ? "admin" : "teacher";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = username.trim();
    if (!USERNAME_RE.test(name)) return setProblem("Username: 3–50 characters, only letters, numbers, . _ -");
    if (!fullName.trim()) return setProblem("Please enter the full name.");
    if (password.length < MIN_PASSWORD) return setProblem(`Password: at least ${MIN_PASSWORD} characters.`);
    setProblem(null);
    create.mutate({ username: name, full_name: fullName.trim(), password, role });
  }

  return (
    <form className="panel form-grid" onSubmit={handleSubmit}>
      <h2>New {word}</h2>
      {role === "admin" && (
        <p className="muted">An admin adds their own teachers and sees only them, not other admins.</p>
      )}
      <label>
        Username
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={50}
          required
        />
      </label>
      <label>
        Full name
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="off" maxLength={MAX_NAME} required />
      </label>
      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={MIN_PASSWORD}
          required
        />
      </label>
      {(problem || create.error) && (
        <p className="error" role="alert">
          {problem ?? accountErrorText(create.error)}
        </p>
      )}
      <div className="row-actions">
        <button type="submit" className="btn btn-primary" disabled={create.isPending}>
          {create.isPending ? "Saving…" : `Add ${word}`}
        </button>
        <button type="button" className="btn" onClick={() => onDone(null)} disabled={create.isPending}>
          Cancel
        </button>
      </div>
    </form>
  );
}

type RowProps = {
  account: Account;
  /** The name opens this page (an admin's teachers). */
  to?: string;
  /** The row's own cell: an admin's teachers, or who added a teacher. */
  extra?: ReactNode;
  /** Superadmin: "Make admin" / "Make teacher". */
  canChangeRole?: boolean;
  /** Said before deleting or changing the role, e.g. what happens to an admin's teachers. */
  deleteNote?: string;
  roleNote?: string;
  onNotice: (text: string) => void;
};

/** One account: name, status, date added; "Edit" opens its editor below. */
export function AccountRow({ account, to, extra, onNotice, ...editor }: RowProps) {
  const [open, setOpen] = useState(false);
  const words = displayName(account).trim().split(/\s+/);
  const initials = words
    .slice(0, 2)
    .map((w) => Array.from(w)[0] ?? "")
    .join("")
    .toUpperCase();
  const name = (
    <>
      <strong>{displayName(account)}</strong>
      <span className="muted">{account.username}</span>
    </>
  );

  return (
    <li className={account.is_active ? "account" : "account is-blocked"}>
      <div className="account-row">
        <span className="avatar" aria-hidden="true">
          {initials}
        </span>
        {to ? (
          <Link to={to} className="account-name account-link">
            {name}
          </Link>
        ) : (
          <div className="account-name">{name}</div>
        )}
        <div className="account-meta">
          <span className={account.is_active ? "badge badge-ok" : "badge badge-off"}>
            {account.is_active ? "Active" : "Blocked"}
          </span>
          <span className="account-date">Added {dateText(account.created_at)}</span>
          <span className="account-extra">{extra}</span>
        </div>
        <button
          type="button"
          className={open ? "btn account-edit-btn is-open" : "btn account-edit-btn"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? "close" : "pencil"} size={18} />
          {open ? "Close" : "Edit"}
        </button>
      </div>
      {open && <AccountEditor account={account} onNotice={onNotice} onClose={() => setOpen(false)} {...editor} />}
    </li>
  );
}

type Patch = Partial<{ full_name: string; password: string; is_active: boolean; role: Account["role"] }>;

type EditorProps = Omit<RowProps, "to" | "extra"> & { onClose: () => void };

/** Name and new password; block / unblock, role (superadmin) and delete, the last two after a confirmation. */
function AccountEditor({ account, canChangeRole, deleteNote, roleNote, onNotice, onClose }: EditorProps) {
  const [fullName, setFullName] = useState(account.full_name);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"delete" | "role" | null>(null);
  const name = displayName(account);
  const otherRole = account.role === "admin" ? "teacher" : "admin";

  const update = useMutation({
    mutationFn: (patch: Patch) =>
      api<Account>(`/admin/users/${account.id}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: (_, patch) => {
      void refreshAccounts();
      if (patch.role) {
        onNotice(`${name} is ${patch.role === "admin" ? "an admin" : "a teacher"} now.`);
      } else if (patch.is_active !== undefined) {
        onNotice(patch.is_active ? `${name} can log in again.` : `${name} is blocked and logged out.`);
      } else {
        onNotice(patch.password ? `Saved. ${name} logs in with the new password from now on.` : "Saved.");
        onClose();
      }
    },
    onError: refreshIfGone,
  });
  const remove = useMutation({
    mutationFn: () => api<void>(`/admin/users/${account.id}`, { method: "DELETE" }),
    onSuccess: () => {
      void refreshAccounts();
      onNotice(`${name} was deleted.`);
    },
    onError: refreshIfGone,
  });
  const busy = update.isPending || remove.isPending;
  const saving = update.isPending && (update.variables.full_name !== undefined || update.variables.password !== undefined);
  const failure = update.error ?? remove.error;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const patch: Patch = {};
    const trimmed = fullName.trim();
    if (trimmed && trimmed !== account.full_name) patch.full_name = trimmed;
    if (password) {
      if (password.length < MIN_PASSWORD) return setProblem(`Password: at least ${MIN_PASSWORD} characters.`);
      patch.password = password;
    }
    setProblem(null);
    if (Object.keys(patch).length === 0) return onClose();
    update.mutate(patch);
  }

  return (
    <div className="account-edit">
      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="account-fields">
          <label>
            Full name
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="off" maxLength={MAX_NAME} />
          </label>
          <label>
            {/* One grid row with its hint: the label is a grid (text, then the field). */}
            <span>
              New password <span className="muted">(empty: keep it)</span>
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </label>
        </div>
        <p className="muted account-hint">A new password ends the current session of this account within an hour.</p>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        <div className="row-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {saving ? "Saving…" : "Save changes"}
          </button>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>

      {confirm === null ? (
        <div className="account-more">
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => update.mutate({ is_active: !account.is_active })}
          >
            {account.is_active ? "Block" : "Unblock"}
          </button>
          {canChangeRole && (
            <button type="button" className="btn" disabled={busy} onClick={() => setConfirm("role")}>
              <Icon name={otherRole === "admin" ? "shield" : "user"} size={18} />
              Make {otherRole}
            </button>
          )}
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => setConfirm("delete")}>
            Delete
          </button>
        </div>
      ) : (
        <div className={confirm === "delete" ? "confirm confirm-danger" : "confirm"}>
          <p>
            {confirm === "delete" ? (
              <>
                Delete <strong>{name}</strong>? {deleteNote} This cannot be undone.
              </>
            ) : (
              <>
                Make <strong>{name}</strong> {otherRole === "admin" ? "an admin" : "a teacher"}? {roleNote}
              </>
            )}
          </p>
          <div className="row-actions">
            {confirm === "delete" ? (
              <button type="button" className="btn btn-danger" onClick={() => remove.mutate()} disabled={busy}>
                {remove.isPending ? "Deleting…" : "Yes, delete"}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => update.mutate({ role: otherRole })}
                disabled={busy}
              >
                {update.isPending ? "Saving…" : `Yes, make ${otherRole}`}
              </button>
            )}
            <button type="button" className="btn" onClick={() => setConfirm(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {failure && (
        <p className="error" role="alert">
          {accountErrorText(failure)}
        </p>
      )}
    </div>
  );
}
