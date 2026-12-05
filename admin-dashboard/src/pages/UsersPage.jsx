// Every account, with search, filters, and buttons to suspend or reactivate one.
import { useState } from 'react';
// Load the calls to the server.
import { listUsers, updateUser } from '../api/adminApi';
// Load the sign-in details, to recognise the administrator's own row.
import { useAuth } from '../context/AuthContext';
// Load the helpers.
import useLoad from '../utils/useLoad';
// Load the helper that waits until typing stops.
import useDebounced from '../utils/useDebounced';
// Load the role names and the date helper.
import { ROLE_LABELS, formatDate } from '../utils/labels';
// Load the shared pieces.
import { AccountBadge } from '../components/Badge';
// Load the pop-up that asks for a reason.
import ActionDialog from '../components/ActionDialog';
// Load the page buttons.
import Pagination from '../components/Pagination';
// Load the message box.
import Notice from '../components/Notice';

// How many accounts appear on one page.
const PAGE_SIZE = 10;

// Shows the account list.
export default function UsersPage() {
  // Who is signed in (their own row has no buttons).
  const { user: me } = useAuth();
  // The words typed in the search box.
  const [search, setSearch] = useState('');
  // Only one role, or all.
  const [role, setRole] = useState('');
  // Only active or only suspended, or all.
  const [accountStatus, setAccountStatus] = useState('');
  // Which page of results is showing.
  const [page, setPage] = useState(1);
  // The suspend or reactivate question that is open, if any: { kind, user }.
  const [action, setAction] = useState(null);
  // A short "it worked" message.
  const [message, setMessage] = useState(null);

  // The search words after the person stops typing. The server needs at least two letters.
  const settled = useDebounced(search.trim());
  // Only send a search that is long enough.
  const q = settled.length >= 2 ? settled : '';

  // Load a page of accounts again whenever the page or a filter changes.
  const { data, error, loading, reload } = useLoad(() => listUsers({ q, role, accountStatus, page, limit: PAGE_SIZE }), [q, role, accountStatus, page]);

  // Suspend or reactivate the account the pop-up is about.
  async function changeStatus() {
    // The new status depends on which question was asked.
    const next = action.kind === 'suspend' ? 'SUSPENDED' : 'ACTIVE';
    // Tell the server.
    await updateUser(action.user.id, { accountStatus: next });
    // The pop-up is finished.
    setAction(null);
    // Say what happened.
    setMessage(action.kind === 'suspend' ? `${action.user.fullName} has been suspended.` : `${action.user.fullName} has been reactivated.`);
    // Show the new state of the list.
    reload();
  }

  // The screen.
  return (
    <div>
      {/* The page title. */}
      <h1>Users</h1>

      {/* The search box and the two filters. */}
      <div className="toolbar">
        <label className="field">
          <span>Search</span>
          <input type="search" value={search} placeholder="Name or email…" onChange={(event) => {
            // Remember what was typed.
            setSearch(event.target.value);
            // Show the first page of the new results.
            setPage(1);
          }} />
        </label>
        <label className="field">
          <span>Role</span>
          <select value={role} onChange={(event) => {
            // Remember the chosen role.
            setRole(event.target.value);
            // Show the first page of the new results.
            setPage(1);
          }}>
            <option value="">All</option>
            {Object.entries(ROLE_LABELS).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Account</span>
          <select value={accountStatus} onChange={(event) => {
            // Remember the chosen account status.
            setAccountStatus(event.target.value);
            // Show the first page of the new results.
            setPage(1);
          }}>
            <option value="">All</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </label>
      </div>

      {/* The result of the last change. */}
      {message ? <Notice tone="success">{message}</Notice> : null}
      {/* A problem loading the list. */}
      {error ? <Notice onRetry={reload}>{error.message}</Notice> : null}
      {/* Waiting for the first answer. */}
      {loading && !data ? <p>Loading…</p> : null}

      {/* The table and the page buttons. */}
      {data ? (
        <section className="card" aria-busy={loading}>
          {data.users.length === 0 ? (
            <p className="empty">No accounts found.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Email</th>
                    <th scope="col">Role</th>
                    <th scope="col">Account</th>
                    <th scope="col">Joined</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((person) => (
                    <tr key={person.id}>
                      <td>{person.fullName}</td>
                      <td>{person.email}</td>
                      <td>{ROLE_LABELS[person.role] || person.role}</td>
                      <td>
                        <AccountBadge status={person.accountStatus} />
                      </td>
                      <td>{formatDate(person.createdAt)}</td>
                      {/* Your own row has no buttons: the server refuses changes to your own account anyway. */}
                      <td>
                        {person.id === me.id ? (
                          <span className="muted">This is you</span>
                        ) : person.accountStatus === 'ACTIVE' ? (
                          <button type="button" className="btn btn-small btn-outline" onClick={() => {
                              // Forget the last message.
                              setMessage(null);
                              // Ask the administrator to confirm suspending this account.
                              setAction({ kind: 'suspend', user: person });
                            }} aria-label={`Suspend ${person.fullName}`}>
                            Suspend
                          </button>
                        ) : (
                          <button type="button" className="btn btn-small btn-outline" onClick={() => {
                              // Forget the last message.
                              setMessage(null);
                              // Ask the administrator to confirm reactivating this account.
                              setAction({ kind: 'reactivate', user: person });
                            }} aria-label={`Reactivate ${person.fullName}`}>
                            Reactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination meta={data.meta} onPage={setPage} />
        </section>
      ) : null}

      {/* The "suspend this account?" question. */}
      {action && action.kind === 'suspend' ? (
        <ActionDialog
          title={`Suspend ${action.user.fullName}?`}
          message="They will be signed out on their next action and cannot log in until you reactivate them. Their reports stay as they are."
          confirmLabel="Suspend account"
          danger
          onConfirm={changeStatus}
          onCancel={() => setAction(null)}
        />
      ) : null}
      {/* The "reactivate this account?" question. */}
      {action && action.kind === 'reactivate' ? (
        <ActionDialog
          title={`Reactivate ${action.user.fullName}?`}
          message="They will be able to log in and use FINDIT again."
          confirmLabel="Reactivate account"
          onConfirm={changeStatus}
          onCancel={() => setAction(null)}
        />
      ) : null}
    </div>
  );
}
