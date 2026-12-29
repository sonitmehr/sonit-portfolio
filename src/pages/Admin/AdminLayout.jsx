import { useState, useEffect } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { PsnLoginNotice } from "./Gaming/PsnLogin";
import { forgetKeys } from "./Growth/NetWorth/vault";
import Icon from "./Icon";
import { barItems, more, navItems } from "./navItems";
import { useThemeColor } from "./useThemeColor";
import "./material.css";
import "./AdminLayout.css";

const AdminLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Lets "Add to Home Screen" make an app that opens on Growth and can get reminders. The
  // link is only on admin pages, so the public site never offers visitors the admin as an app.
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = "/admin.webmanifest";
    document.head.append(link);
    return () => link.remove();
  }, []);

  useThemeColor();

  const signOut = async () => {
    // After signing in again, Net worth asks for its passphrase.
    forgetKeys().catch((err) => console.warn("Could not lock net worth:", err));
    try {
      await logout();
      navigate("/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  const current = [...navItems, more].find(({ path }) => pathname.startsWith(path));
  const menuLabel = collapsed ? "Expand menu" : "Collapse menu";

  return (
    <div className={`admin-wrapper md-page ${collapsed ? "is-collapsed" : ""}`}>
      <aside className="admin-sidebar md">
        <div className="admin-sidebar-head">
          <button
            type="button"
            className="md-icon-btn"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={menuLabel}
            title={menuLabel}
          >
            <Icon name="menu" />
          </button>
          {!collapsed && <span>Sonit Admin</span>}
        </div>
        <nav aria-label="Admin pages">
          {navItems.map(({ path, label, icon }) => (
            <NavLink key={path} to={path} className="admin-nav-item md-hover">
              <Icon name={icon} />
              {label}
            </NavLink>
          ))}
        </nav>
        <button type="button" className="admin-nav-item md-hover" onClick={signOut}>
          <Icon name="logout" />
          Sign out
        </button>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar md">
          <h1>{current?.label ?? "Admin"}</h1>
          <a href="/" target="_blank" rel="noopener noreferrer" className="md-btn">
            View site
            <Icon name="newTab" />
          </a>
        </header>

        <main className="admin-page-content">
          {/* The Gaming page has its own box about the PlayStation login. */}
          {current?.path !== "/admin/gaming" && <PsnLoginNotice />}
          <Outlet context={{ signOut }} />
        </main>
      </div>

      {/* Phones have this bar instead of the menu on the side. */}
      <nav className="admin-bar md" aria-label="Admin pages">
        {[...barItems, more].map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            // "More" stays lit on the pages that are reached through it.
            className={`admin-nav-item ${item === more && !barItems.includes(current) ? "active" : ""}`}
          >
            <Icon name={item.icon} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

export default AdminLayout;
