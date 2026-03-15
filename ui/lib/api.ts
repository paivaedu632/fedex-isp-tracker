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
): Promise<{ 
  isps: ISP[], 
  station_billing: any 
}> {
  const res = await fetch(`${API_BASE}/api/stations/${stationId}/isps`, {
    headers: getHeaders(token),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Failed to fetch ISPs: ${res.status}`);
  return res.json();
}

export async function fetchForensicCheckout(
  stationId: string,
  tier: "pro" | "enterprise" = "pro"
): Promise<{ checkout_url: string }> {
  const res = await fetch(`${API_BASE}/api/stations/${stationId}/checkout-forensics?tier=${tier}`);
  if (!res.ok) throw new Error("Failed to fetch checkout URL");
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

export async function addDriver(
  ispId: string,
  driver: { name: string; cdl_number?: string; medical_card_expiration: string },
  token: string
) {
  const res = await fetch(`${API_BASE}/api/isps/${ispId}/drivers`, {
    method: "POST",
    headers: getHeaders(token),
    body: JSON.stringify(driver),
  });
  if (!res.ok) throw new Error("Failed to add driver");
  return res.json();
}

export async function deleteDriver(driverId: string, token: string) {
  const res = await fetch(`${API_BASE}/api/drivers/${driverId}`, {
    method: "DELETE",
    headers: getHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to delete driver");
  return res.json();
}

export async function mandateISP(ispId: string, token: string) {
  const res = await fetch(`${API_BASE}/api/isps/${ispId}/mandate`, {
    method: "POST",
    headers: getHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to send compliance mandate");
  return res.json();
}
