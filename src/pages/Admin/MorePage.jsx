import { NavLink, useOutletContext } from "react-router-dom";
import Icon from "./Icon";
import { moreItems } from "./navItems";

/** On phones: the pages that have no room in the bar at the bottom. */
const MorePage = () => {
  const { signOut } = useOutletContext();

  return (
    <nav className="md" aria-label="More pages">
      {moreItems.map(({ path, label, icon }) => (
        <NavLink key={path} to={path} className="admin-nav-item md-hover">
          <Icon name={icon} />
          {label}
        </NavLink>
      ))}
      <button type="button" className="admin-nav-item md-hover" onClick={signOut}>
        <Icon name="logout" />
        Sign out
      </button>
    </nav>
  );
};

export default MorePage;
