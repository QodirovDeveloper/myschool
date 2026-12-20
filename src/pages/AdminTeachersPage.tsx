import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { queryClient, teachersKey, useMe, useTeachers } from "../api/queries";
import type { Teacher } from "../api/types";
import { Icon } from "../ui/Icon";

// Rules from the API guide (section 7).
const USERNAME_RE = /^[A-Za-z0-9._-]{3,50}$/;
const MIN_PASSWORD = 8;

function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
  if (error.status === 409) return "This username is already taken.";
  if (error.status === 403) return "Only administrators can do this.";
  return error.message;
}

const refreshList = () => queryClient.invalidateQueries({ queryKey: teachersKey });

/** Admin only: the API refuses teachers with 403 too, this just hides the page. */
export function AdminTeachersPage() {
  const me = useMe();
  if (me.isPending) return <p className="muted">Loading…</p>;
  if (me.error) return <p className="error-box">Could not check your account: {me.error.message}</p>;
  if (me.data.role !== "admin") return <p className="error-box">This page is only for administrators.</p>;
  return <Teachers meId={me.data.id} />;
}

function Teachers({ meId }: { meId: number }) {
  const { data: teachers, error, isPending, refetch } = useTeachers();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <div className="level-head">
        <div>
          <p className="eyebrow">
            <span className="dot" />
            Administration
          </p>
          <h1>Teachers</h1>
        </div>
        {!adding && (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            <Icon name="plus" size={20} />
            Add teacher
          </button>
        )}
      </div>
      {adding && <AddTeacherForm onDone={() => setAdding(false)} />}

      {error ? (
        <div className="error-box" role="alert">
          <p>Could not load the teachers: {errorText(error)}</p>
          <button type="button" className="btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : isPending ? (
        <p className="muted">Loading teachers…</p>
      ) : (
        <ul className="teacher-list">
          {teachers.map((teacher) => (
            <TeacherRow key={teacher.id} teacher={teacher} isMe={teacher.id === meId} />
          ))}
        </ul>
      )}
    </>
  );
}

function AddTeacherForm({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: (body: { username: string; full_name: string; password: string }) =>
      api<Teacher>("/admin/teachers", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      void refreshList();
      onDone();
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = username.trim();
    if (!USERNAME_RE.test(name)) return setProblem("Username: 3–50 characters, only letters, numbers, . _ -");
    if (!fullName.trim()) return setProblem("Please enter the full name.");
    if (password.length < MIN_PASSWORD) return setProblem(`Password: at least ${MIN_PASSWORD} characters.`);
    setProblem(null);
    create.mutate({ username: name, full_name: fullName.trim(), password });
  }

  return (
    <form className="panel form-grid" onSubmit={handleSubmit}>
      <h2>New teacher</h2>
      <label>
        Username
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
      </label>
      <label>
        Full name
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="off" required />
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
          {problem ?? errorText(create.error)}
        </p>
      )}
      <div className="row-actions">
        <button type="submit" className="btn btn-primary" disabled={create.isPending}>
          {create.isPending ? "Saving…" : "Add teacher"}
        </button>
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

type Patch = Partial<{ full_name: string; password: string; is_active: boolean }>;

function TeacherRow({ teacher, isMe }: { teacher: Teacher; isMe: boolean }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const update = useMutation({
    mutationFn: (patch: Patch) =>
      api<Teacher>(`/admin/teachers/${teacher.id}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: () => {
      void refreshList();
      setMode("view");
    },
  });
  const remove = useMutation({
    mutationFn: () => api<void>(`/admin/teachers/${teacher.id}`, { method: "DELETE" }),
    onSuccess: () => void refreshList(),
  });
  const failure = update.error ?? remove.error;
  const busy = update.isPending || remove.isPending;

  return (
    <li className="panel teacher">
      <div className="teacher-head">
        <div>
          <strong>{teacher.full_name || teacher.username}</strong>
          {isMe && <span className="muted"> (you)</span>}
          <p className="muted">
            {teacher.username} · added {new Date(teacher.created_at).toLocaleDateString()}
          </p>
        </div>
        <span className="badges">
          {teacher.role === "admin" && <span className="badge">Admin</span>}
          <span className={teacher.is_active ? "badge badge-ok" : "badge badge-off"}>
            {teacher.is_active ? "Active" : "Blocked"}
          </span>
        </span>
      </div>

      {mode === "view" && (
        <div className="row-actions">
          <button type="button" className="btn" onClick={() => setMode("edit")} disabled={busy}>
            Edit
          </button>
          {/* The API refuses blocking or deleting your own account (400). */}
          {!isMe && (
            <>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => update.mutate({ is_active: !teacher.is_active })}
              >
                {teacher.is_active ? "Block" : "Unblock"}
              </button>
              <button type="button" className="btn btn-danger" onClick={() => setMode("delete")} disabled={busy}>
                Delete
              </button>
            </>
          )}
        </div>
      )}

      {mode === "edit" && (
        <EditTeacherForm
          teacher={teacher}
          busy={update.isPending}
          onSave={(patch) => update.mutate(patch)}
          onCancel={() => {
            update.reset();
            setMode("view");
          }}
        />
      )}

      {mode === "delete" && (
        <div className="confirm">
          <p>
            Delete <strong>{teacher.full_name || teacher.username}</strong>? This cannot be undone.
          </p>
          <div className="row-actions">
            <button type="button" className="btn btn-danger" onClick={() => remove.mutate()} disabled={busy}>
              {remove.isPending ? "Deleting…" : "Yes, delete"}
            </button>
            <button type="button" className="btn" onClick={() => setMode("view")} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {failure && (
        <p className="error" role="alert">
          {errorText(failure)}
        </p>
      )}
    </li>
  );
}

type EditProps = { teacher: Teacher; busy: boolean; onSave: (patch: Patch) => void; onCancel: () => void };

function EditTeacherForm({ teacher, busy, onSave, onCancel }: EditProps) {
  const [fullName, setFullName] = useState(teacher.full_name);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const patch: Patch = {};
    if (fullName.trim() && fullName.trim() !== teacher.full_name) patch.full_name = fullName.trim();
    if (password) {
      if (password.length < MIN_PASSWORD) return setProblem(`Password: at least ${MIN_PASSWORD} characters.`);
      patch.password = password;
    }
    if (Object.keys(patch).length === 0) return onCancel();
    setProblem(null);
    onSave(patch);
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <label>
        Full name
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="off" />
      </label>
      <label>
        New password <span className="muted">(leave empty to keep it)</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      <p className="muted">A new password ends this teacher's current session within an hour.</p>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <div className="row-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
