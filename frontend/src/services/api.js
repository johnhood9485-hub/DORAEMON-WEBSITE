const API_URL = import.meta.env.VITE_API_URL || "";

export async function getBotStatus() {
  try {
    const response = await fetch(`${API_URL}/api/status`);

    if (!response.ok) throw new Error("API unavailable");

    return await response.json();
  } catch {
    return {
      online: false,
      status: "OFFLINE",
      servers: 0,
      users: 0,
      ping: null,
      uptime: "Unavailable"
    };
  }
}
