import { Bot, Home, Crown, LayoutDashboard } from "lucide-react";

export default function Navbar({ page, setPage }) {
  const links = [
    { name: "Home", icon: Home },
    { name: "Premium", icon: Crown },
    { name: "Dashboard", icon: LayoutDashboard }
  ];

  return (
    <nav className="navbar">
      <div className="brand">
        <Bot size={28} />
        DORAEMON
      </div>

      <div className="nav-links">
        {links.map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={page === name ? "active" : ""}
            onClick={() => setPage(name)}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
      </div>

      <a className="discord-btn"
         href="https://discord.com/oauth2/authorize"
         target="_blank"
         rel="noreferrer">
        Invite Bot
      </a>
    </nav>
  );
}
