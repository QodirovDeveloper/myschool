import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { useAccounts } from "../api/queries";
import type { Account, Me } from "../api/types";
import {
  AccountRow,
  AddAccountForm,
  AdminHead,
  countText,
  displayName,
  ForRoles,
  ListStatus,
  useNotice,
} from "../admin/accounts";
import { Icon } from "../ui/Icon";

/**
 * `/admin/teachers`. Superadmin: every teacher, who added them (filter `?by=<account id>` or
 * `?by=none`, also the link from an admin's row) and "Make admin". Admin: "My teachers", only
 * the teachers they added, without roles.
 */
export function TeachersPage() {
  return (
    <ForRoles allow={["superadmin", "admin"]} denied="This page is only for admins.">
      {(me) => (me.role === "superadmin" ? <AllTeachers me={me} /> : <MyTeachers />)}
    </ForRoles>
  );
}

function AddButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className="btn btn-primary" onClick={onClick}>
      <Icon name="plus" size={20} />
      {label}
    </button>
  );
}

const addedText = (name: string, account: Account) => `${name} can log in now as “${account.username}”.`;

function MyTeachers() {
  const query = useAccounts();
  // The API sends an admin only their own teachers; an account the superadmin made an admin is not one.
  const teachers = useMemo(() => query.data?.filter((a) => a.role === "teacher"), [query.data]);
  const [adding, setAdding] = useState(false);
  const [notice, notify] = useNotice();

  return (
    <>
      <AdminHead title="My teachers" summary={countText(teachers, "teacher")}>
        {!adding && <AddButton label="Add teacher" onClick={() => setAdding(true)} />}
      </AdminHead>
      {adding && (
        <AddAccountForm
          role="teacher"
          onDone={(created) => {
            setAdding(false);
            if (created) notify(addedText(displayName(created), created));
          }}
        />
      )}
      {!teachers ? (
        <ListStatus query={query} what="teachers" />
      ) : teachers.length === 0 ? (
        <p className="muted empty-list">No teachers yet. Add the first one with “Add teacher”.</p>
      ) : (
        <ul className="account-list">
          {teachers.map((teacher) => (
            <AccountRow key={teacher.id} account={teacher} onNotice={notify} />
          ))}
        </ul>
      )}
      {notice}
    </>
  );
}

type Option = { value: string; label: string; count: number };

/** "Added by" choices: every admin (also those without teachers yet), the superadmin, nobody. */
function addedByOptions(teachers: Account[], admins: Account[], me: Me): Option[] {
  const counts = new Map<string, number>();
  for (const t of teachers) {
    const key = t.created_by_id === null ? "none" : String(t.created_by_id);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const options: Option[] = [{ value: "", label: "Everyone", count: teachers.length }];
  const listed = new Set(["none", String(me.id)]);
  for (const a of admins) {
    listed.add(String(a.id));
    options.push({ value: String(a.id), label: displayName(a), count: counts.get(String(a.id)) ?? 0 });
  }
  // Teachers of an account that is no longer an admin (made a teacher again).
  for (const t of teachers) {
    const key = String(t.created_by_id);
    if (t.created_by_id === null || listed.has(key)) continue;
    listed.add(key);
    options.push({ value: key, label: t.created_by_username ?? `#${key}`, count: counts.get(key) ?? 0 });
  }
  options.push({ value: String(me.id), label: "You", count: counts.get(String(me.id)) ?? 0 });
  // created_by null: made on the server, or the admin who added them was deleted.
  options.push({ value: "none", label: "No admin", count: counts.get("none") ?? 0 });
  return options;
}

function addedByText(teacher: Account, me: Me): string {
  if (teacher.created_by_id === null) return "No admin";
  if (teacher.created_by_id === me.id) return "Added by you";
  return `Added by ${teacher.created_by_username ?? "an admin"}`;
}

function AllTeachers({ me }: { me: Me }) {
  const teachersQuery = useAccounts({ role: "teacher" });
  const adminsQuery = useAccounts({ role: "admin" });
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const [notice, notify] = useNotice();

  const teachers = teachersQuery.data;
  const options = useMemo(
    () => addedByOptions(teachers ?? [], adminsQuery.data ?? [], me),
    [teachers, adminsQuery.data, me],
  );
  const wanted = params.get("by") ?? "";
  // An unknown filter (e.g. a deleted admin's link) shows everyone, once the admins are known.
  const by = options.some((o) => o.value === wanted) || adminsQuery.isPending ? wanted : "";
  const shown = useMemo(
    () =>
      teachers?.filter((t) =>
        by === "" ? true : by === "none" ? t.created_by_id === null : String(t.created_by_id) === by,
      ),
    [teachers, by],
  );
  const chosen = options.find((o) => o.value === by);

  return (
    <>
      <AdminHead title="Teachers" summary={countText(teachers, "teacher")}>
        {!adding && <AddButton label="Add teacher" onClick={() => setAdding(true)} />}
      </AdminHead>
      {adding && (
        <AddAccountForm
          role="teacher"
          onDone={(created) => {
            setAdding(false);
            if (created) notify(addedText(displayName(created), created));
          }}
        />
      )}

      <div className="list-tools">
        <label className="inline-label">
          Added by
          <select value={by} onChange={(e) => setParams(e.target.value ? { by: e.target.value } : {}, { replace: true })}>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label} ({o.count})
              </option>
            ))}
          </select>
        </label>
        {by !== "" && shown && teachers && (
          <span className="muted">
            {shown.length} of {teachers.length}
          </span>
        )}
      </div>

      {!shown ? (
        <ListStatus query={teachersQuery} what="teachers" />
      ) : shown.length === 0 ? (
        <p className="muted empty-list">
          {by === ""
            ? "No teachers yet."
            : by === "none"
              ? "Every teacher has an admin."
              : by === String(me.id)
                ? "You have not added teachers yet."
                : `${chosen?.label ?? "This admin"} has no teachers yet.`}
        </p>
      ) : (
        <ul className="account-list">
          {shown.map((teacher) => (
            <AccountRow
              key={teacher.id}
              account={teacher}
              extra={addedByText(teacher, me)}
              canChangeRole
              roleNote="Admins add teachers and manage only the teachers they add."
              onNotice={notify}
            />
          ))}
        </ul>
      )}
      {notice}
    </>
  );
}
