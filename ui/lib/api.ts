import { ISP } from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// For the MVP, auth token is just a station/ISP UUID
const getHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
});

export async function fetchStationISPs(
  stationId: string,
  token: string
): Promise<ISP[]> {
  const res = await fetch(`${API_BASE}/api/stations/${stationId}/isps`, {
    headers: getHeaders(token),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Failed to fetch ISPs: ${res.status}`);
  return res.json();
}

export async function startHunt(
  stationId: string,
  zipCode: string,
  token: string
): Promise<{ status: string; zip_code: string }> {
  const res = await fetch(
    `${API_BASE}/api/stations/${stationId}/hunt?zip_code=${zipCode}`,
    {
      method: "POST",
      headers: getHeaders(token),
    }
  );
  if (!res.ok) throw new Error(`Hunt failed: ${res.status}`);
  return res.json();
}

export async function fetchHuntStatus(
  stationId: string,
  token: string
): Promise<{ hunt_status: string }> {
  const res = await fetch(`${API_BASE}/api/stations/${stationId}/status`, {
    headers: getHeaders(token),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Status check failed: ${res.status}`);
  return res.json();
}

export async function fetchISPDashboard(
  ispId: string,
  token: string
): Promise<{ isp: ISP; drivers: any[] } | { error: string; checkout_url: string }> {
  const res = await fetch(`${API_BASE}/api/isps/${ispId}/dashboard`, {
    headers: getHeaders(token),
    cache: "no-store",
  });
  return res.json();
}
