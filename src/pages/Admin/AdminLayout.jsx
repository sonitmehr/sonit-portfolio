import React, { useState, useEffect } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { PsnLoginNotice } from "./Gaming/PsnLogin";
import { forgetKeys } from "./Growth/NetWorth/vault";
import "./AdminLayout.css";

const navItems = [
  { path: "/admin/growth", label: "Growth", icon: "🌱" },
  { path: "/admin/bucket-list", label: "Bucket List", icon: "🗺️" },
  { path: "/admin/blog", label: "Blog", icon: "📝" },
  { path: "/admin/gaming", label: "Gaming", icon: "🎮" },
  { path: "/admin/stocks", label: "Stocks", icon: "📈" },
  { path: "/admin/credit-cards", label: "Cards", icon: "💳" },
  { path: "/expense-tracker", label: "Expenses", icon: "💸" },
  { path: "/admin/public-pages", label: "Page Builder", icon: "🌐" },
  { path: "/admin/settings", label: "Settings", icon: "⚙️" }
];

const AdminLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Lets "Add to Home Screen" make an app that opens on Growth and can get reminders. The
  // link is only on admin pages, so the public site never offers visitors the admin as an app.
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = "/admin.webmanifest";
    document.head.append(link);
    return () => link.remove();
  }, []);

  const handleLogout = async () => {
    // After signing in again, Net worth asks for its passphrase.
    forgetKeys().catch((err) => console.warn("Could not lock net worth:", err));
    try {
      await logout();
      navigate("/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  // Find active item title for top bar
  const activeNavItem = navItems.find(item => location.pathname.startsWith(item.path));

  return (
    <div className={`admin-wrapper ${collapsed ? "sidebar-collapsed" : ""}`}>
      {/* Desktop Sidebar */}
      <aside className={`admin-sidebar ${collapsed ? "collapsed" : ""}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <div className="brand-icon-shield">🛡️</div>
            {!collapsed && (
              <div className="brand-text">
                <span className="brand-name">Sonit Admin</span>
              </div>
            )}
          </div>
          <button 
            className="sidebar-toggle-btn"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {collapsed ? "→" : "←"}
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => 
                `sidebar-nav-item ${isActive ? "active" : ""}`
              }
              title={collapsed ? item.label : ""}
            >
              <span className="nav-item-icon">{item.icon}</span>
              {!collapsed && <span className="nav-item-label">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <a href="/" target="_blank" rel="noopener noreferrer" className="sidebar-action-btn">
            <span>🌐</span>
            {!collapsed && <span>View Public Site</span>}
          </a>
          <button onClick={handleLogout} className="sidebar-action-btn" style={{ color: "#ff6b6b" }}>
            <span>🚪</span>
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="admin-main">
        {/* Top Sticky Bar */}
        <header className="admin-topbar">
          <div className="topbar-left">
            <h1 className="topbar-page-title">
              {activeNavItem ? `${activeNavItem.icon} ${activeNavItem.label}` : "Control Center"}
            </h1>
          </div>

          <div className="topbar-right">
            <a href="/" target="_blank" rel="noopener noreferrer" className="topbar-site-link">
              <span>View Site ↗</span>
            </a>
          </div>
        </header>

        {/* Page Content Outlet */}
        <main className="admin-page-content">
          {/* The Gaming page has its own box about the PlayStation login. */}
          {activeNavItem?.path !== "/admin/gaming" && <PsnLoginNotice />}
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="admin-mobile-nav">
        {navItems.slice(0, 5).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => 
              `mobile-nav-item ${isActive ? "active" : ""}`
            }
          >
            <span className="mobile-nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
        <NavLink
          to="/admin/settings"
          className={({ isActive }) => 
            `mobile-nav-item ${isActive ? "active" : ""}`
          }
        >
          <span className="mobile-nav-icon">⚙️</span>
          <span>More</span>
        </NavLink>
      </nav>
    </div>
  );
};

export default AdminLayout;
