import { expect, type APIRequestContext, type Page } from "@playwright/test";

export type RoleKey = "ADMIN" | "AUDITOR" | "TECHNICIAN";

const DEFAULT_NAMES: Record<RoleKey, string> = {
  ADMIN: "demo_admin", AUDITOR: "demo_auditor", TECHNICIAN: "demo_technician",
};

export const API = (process.env.API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export function creds(role: RoleKey) {
  const password = process.env[`EVAL_${role}_PASSWORD`];
  if (!password) throw new Error(`EVAL_${role}_PASSWORD must be set to run the tests.`);
  return { username: process.env[`EVAL_${role}_USERNAME`] || DEFAULT_NAMES[role], password };
}

/** Unique per run so repeated runs never collide on pallet numbers/barcodes. */
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();

export async function uiLogin(page: Page, role: RoleKey) {
  const { username, password } = creds(role);
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("whoami")).toContainText(username);
}

export async function apiToken(request: APIRequestContext, role: RoleKey) {
  const r = await request.post(`${API}/api/auth/login/`, { data: creds(role) });
  expect(r.ok(), `API login as ${role}`).toBeTruthy();
  return (await r.json()).token as string;
}

const auth = (t: string) => ({ Authorization: `Token ${t}` });

export async function freeCells(request: APIRequestContext, token: string): Promise<string[]> {
  const r = await request.get(`${API}/api/warehouse/map/`, { headers: auth(token) });
  const m = await r.json();
  // Prefer the far end of the grid; keeps clear of the demo-seeded pallets.
  return m.cells.filter((c: any) => c.type === "storage" && !c.occupied).map((c: any) => c.location).reverse();
}

export async function apiLoad(request: APIRequestContext, token: string, body: Record<string, unknown>) {
  return request.post(`${API}/api/warehouse/load/`, { headers: auth(token), data: body });
}

export async function apiUnload(request: APIRequestContext, token: string, location: string) {
  return request.post(`${API}/api/warehouse/unload/`, { headers: auth(token), data: { location } });
}

export function palletBody(location: string, tag = uid()) {
  return { pallet_number: `PW-${tag}`, barcode: `BC${tag}`, item_name: `Test item ${tag}`, quantity: 7, location };
}
