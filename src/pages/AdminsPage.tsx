import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useAccounts } from "../api/queries";
import {
  AccountRow,
  AddAccountForm,
  AdminHead,
  countText,
  displayName,
  ForRoles,
  ListStatus,
  plural,
  useNotice,
} from "../admin/accounts";
import { Icon } from "../ui/Icon";

/** `/admin/admins`, superadmin only: the admins, how many teachers each added, add / edit / delete. */
export function AdminsPage() {
  return (
    <ForRoles allow={["superadmin"]} denied="This page is only for the superadmin.">
      {() => <Admins />}
    </ForRoles>
  );
}

/** What happens to an admin's teachers when the admin is deleted or made a teacher. */
function teachersNote(count: number | undefined): string {
  if (count === undefined) return "Their teachers stay; only you will manage them then.";
  if (count === 0) return "They have no teachers.";
  if (count === 1) return "Their 1 teacher stays; only you will manage this teacher then.";
  return `Their ${count} teachers stay; only you will manage them then.`;
}

function Admins() {
  const adminsQuery = useAccounts({ role: "admin" });
  const teachersQuery = useAccounts({ role: "teacher" });
  const [adding, setAdding] = useState(false);
  const [notice, notify] = useNotice();
  const admins = adminsQuery.data;

  // The API gives no count: each admin's teachers are counted in the list of all teachers.
  const counts = useMemo(() => {
    if (!teachersQuery.data) return undefined;
    const map = new Map<number, number>();
    for (const t of teachersQuery.data) {
      if (t.created_by_id !== null) map.set(t.created_by_id, (map.get(t.created_by_id) ?? 0) + 1);
    }
    return map;
  }, [teachersQuery.data]);

  return (
    <>
      <AdminHead title="Admins" summary={countText(admins, "admin")}>
        {!adding && (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            <Icon name="plus" size={20} />
            Add admin
          </button>
        )}
      </AdminHead>
      {adding && (
        <AddAccountForm
          role="admin"
          onDone={(created) => {
            setAdding(false);
            if (created) notify(`${displayName(created)} can log in now as “${created.username}” and add teachers.`);
          }}
        />
      )}

      {!admins ? (
        <ListStatus query={adminsQuery} what="admins" />
      ) : admins.length === 0 ? (
        <p className="muted empty-list">No admins yet. An admin adds and manages their own teachers.</p>
      ) : (
        <ul className="account-list">
          {admins.map((admin) => {
            const count = counts ? (counts.get(admin.id) ?? 0) : undefined;
            const to = `/admin/teachers?by=${admin.id}`;
            return (
              <AccountRow
                key={admin.id}
                account={admin}
                to={to}
                extra={
                  <Link to={to} className="btn btn-chip account-teachers">
                    <Icon name="users" size={16} />
                    {count === undefined ? "Teachers" : plural(count, "teacher")}
                  </Link>
                }
                canChangeRole
                deleteNote={teachersNote(count)}
                roleNote={`They can no longer add teachers. ${teachersNote(count)}`}
                onNotice={notify}
              />
            );
          })}
        </ul>
      )}
      {notice}
    </>
  );
}
