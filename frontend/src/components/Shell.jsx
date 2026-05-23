import { BarChart3, CreditCard, FileCheck2, Headphones, LogOut, UserRound, WalletCards } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const links = [
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  // { to: "/balance", label: "Balance", icon: WalletCards, customerOnly: true },
  { to: "/transactions", label: "Transactions", icon: CreditCard },
  { to: "/loans", label: "Loans", icon: FileCheck2 },
  { to: "/complaints", label: "Support", icon: Headphones },
  { to: "/profile", label: "Profile", icon: UserRound },
];

export default function Shell() {
  const { user, logout } = useAuth();
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span>EB</span> E-Bank</div>
        <nav>
          {links.filter((link) => !link.customerOnly || user?.role !== "ADMIN").map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "active" : "")}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <button className="ghost-button" onClick={logout}><LogOut size={18} /> Logout</button>
      </aside>
      <main className="content">
        <header className="topbar">
          <div>
            <p>{user?.role === "ADMIN" ? "Admin Console" : "Customer Banking"}</p>
            <h1>{user?.first_name || user?.username}</h1>
          </div>
          <span className="role-pill">{user?.role}</span>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
