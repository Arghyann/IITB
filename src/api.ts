export type Role = "admin" | "auditor" | "technician";
export interface User { id: number; username: string; role: Role; is_active: boolean; date_joined: string }
export interface Pallet {
  id: number; pallet_number: string; barcode: string; item_name: string; quantity: number;
  location: string | null; last_location: string | null; status: "stored" | "removed";
  loaded_at: string; loaded_by: string | null; unloaded_at: string | null; unloaded_by: string | null;
}
export interface Cell { location: string; type: "transfer" | "storage"; occupied: boolean; pallet: Pallet | null }
export interface WarehouseMap { capacity: number; occupied: number; free: number; cells: Cell[] }
export interface Shuttle { identifier: string; status: string; battery_percent: number; updated_at: string }
export interface Dashboard {
  capacity: number; occupied: number; free: number; utilization_percent: number; total_units: number;
  history: { date: string; occupied: number; free: number }[];
  recent_operations: { id: number; action: string; pallet_number: string; location: string; username: string; created_at: string }[];
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public errors: Record<string, string[]> = {}) {
    super(message);
  }
}

const KEY = "wms_token";
export const getToken = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
export const setToken = (t: string | null) => {
  try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch { /* storage unavailable */ }
};

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${__API_BASE_URL__}${path}`, {
      method: init.method ?? "GET",
      headers: {
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Token ${token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    // Normalise both {errors:{f:[..]}} and {detail:{detail,field}} shapes from the API.
    const d = data?.detail;
    const message = typeof d === "string" ? d : d?.detail ?? data?.errors?.detail ?? `Request failed (${res.status})`;
    const errors: Record<string, string[]> = { ...(data?.errors ?? {}) };
    if (typeof d === "string" && data?.field) errors[data.field] = [d];
    if (d && typeof d === "object") {
      if (d.field) errors[d.field] = [d.detail];
      Object.assign(errors, d.errors ?? {});
    }
    throw new ApiError(res.status, message, errors);
  }
  return data as T;
}
