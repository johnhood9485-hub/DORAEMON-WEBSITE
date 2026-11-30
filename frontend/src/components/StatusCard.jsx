import { Activity, Server, Users, Clock } from "lucide-react";

export default function StatusCard({ status }) {
  const items = [
    {
      label: "Bot Status",
      value: status.status,
      icon: Activity
    },
    {
      label: "Servers",
      value: status.servers ?? 0,
      icon: Server
    },
    {
      label: "Users",
      value: status.users ?? 0,
      icon: Users
    },
    {
      label: "Uptime",
      value: status.uptime ?? "Unavailable",
      icon: Clock
    }
  ];

  return (
    <div className="stats-grid">
      {items.map(({ label, value, icon: Icon }) => (
        <div className="stat-card" key={label}>
          <Icon size={24} />
          <p>{label}</p>
          <h2>{value}</h2>
        </div>
      ))}
    </div>
  );
}
