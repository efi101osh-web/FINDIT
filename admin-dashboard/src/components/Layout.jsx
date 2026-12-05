// The frame around every screen: the purple side menu and the page area.
import { useAuth } from '../context/AuthContext';

// The screens a person can open, in menu order.
export const PAGES = [
  { id: 'overview', label: 'Overview' },
  { id: 'reports', label: 'Reports' },
  { id: 'claims', label: 'Claims' },
  { id: 'users', label: 'Users' },
];

// Shows the menu on the left and `children` (the chosen screen) on the right.
export default function Layout({ page, onNavigate, children }) {
  // Who is signed in, and how to sign out.
  const { user, signOut } = useAuth();
  // The menu and the page area side by side.
  return (
    <div className="shell">
      {/* The side menu. */}
      <aside className="sidebar">
        {/* The product name. */}
        <div className="brand">
          <strong>FINDIT</strong>
          <span>Admin</span>
        </div>
        {/* The links between screens. */}
        <nav aria-label="Main">
          {PAGES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`nav-item${page === entry.id ? ' nav-item-active' : ''}`}
              aria-current={page === entry.id ? 'page' : undefined}
              onClick={() => onNavigate(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </nav>
        {/* Who is signed in, and the sign-out button. */}
        <div className="sidebar-footer">
          <p>{user.fullName}</p>
          <button type="button" className="btn btn-small btn-light" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      {/* The chosen screen. */}
      <main className="page">{children}</main>
    </div>
  );
}
