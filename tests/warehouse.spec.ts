import { expect, test } from "@playwright/test";
import { API, apiLoad, apiToken, apiUnload, creds, freeCells, palletBody, uid, uiLogin } from "./helpers";

test.describe("technician stock operations", () => {
  test("load then unload a pallet updates the map, counts and details", async ({ page, request }) => {
    const token = await apiToken(request, "TECHNICIAN");
    const [loc] = await freeCells(request, token);
    const p = palletBody(loc);
    try {
      await uiLogin(page, "TECHNICIAN");
      const before = Number(await page.getByTestId("count-occupied").textContent());
      await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "free");

      await page.getByRole("button", { name: "Load pallet" }).click();
      const dlg = page.getByRole("dialog", { name: "Load pallet" });
      await dlg.getByLabel("Pallet number").fill(p.pallet_number);
      await dlg.getByLabel("Barcode").fill(p.barcode);
      await dlg.getByLabel("Item / product name").fill(p.item_name);
      await dlg.getByLabel("Quantity").fill(String(p.quantity));
      await dlg.getByLabel("Destination location").selectOption(loc);
      await dlg.getByRole("button", { name: "Load", exact: true }).click();

      await expect(page.getByTestId("notice")).toContainText(`${p.pallet_number} loaded to ${loc}`);
      await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "occupied");
      await expect(page.getByTestId("count-occupied")).toHaveText(String(before + 1));

      await page.getByTestId(`cell-${loc}`).click();
      await expect(page.getByTestId("pallet-detail")).toContainText(p.barcode);
      await expect(page.getByTestId("pallet-detail")).toContainText(p.item_name);

      await page.getByRole("button", { name: "Unload" }).click();
      await page.getByRole("button", { name: "Confirm unload" }).click();
      await expect(page.getByTestId("notice")).toContainText("returned to A1");
      await expect(page.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "free");
      await expect(page.getByTestId("count-occupied")).toHaveText(String(before));
    } finally {
      await apiUnload(request, token, loc); // no-op (409) if the test already unloaded
    }
  });

  test("loading into a location taken by another session shows a conflict and does not overwrite", async ({ page, request }) => {
    const token = await apiToken(request, "TECHNICIAN");
    const [loc] = await freeCells(request, token);
    const rival = palletBody(loc);
    try {
      await uiLogin(page, "TECHNICIAN");
      await page.getByRole("button", { name: "Load pallet" }).click();
      const dlg = page.getByRole("dialog", { name: "Load pallet" });
      const mine = palletBody(loc);
      await dlg.getByLabel("Pallet number").fill(mine.pallet_number);
      await dlg.getByLabel("Barcode").fill(mine.barcode);
      await dlg.getByLabel("Item / product name").fill(mine.item_name);
      await dlg.getByLabel("Quantity").fill("3");
      await dlg.getByLabel("Destination location").selectOption(loc);

      // Another session grabs the cell while the dialog is still open.
      expect((await apiLoad(request, token, rival)).status()).toBe(201);

      await dlg.getByRole("button", { name: "Load", exact: true }).click();
      await expect(dlg.getByTestId("load-error")).toContainText("already occupied");
      await page.getByRole("button", { name: "Cancel" }).click();
      await page.getByTestId(`cell-${loc}`).click();
      await expect(page.getByTestId("pallet-detail")).toContainText(rival.pallet_number);
    } finally {
      await apiUnload(request, token, loc);
    }
  });

  test("duplicate barcode of a stored pallet is rejected with a field error", async ({ page, request }) => {
    const token = await apiToken(request, "TECHNICIAN");
    const [a, b] = await freeCells(request, token);
    const first = palletBody(a);
    try {
      expect((await apiLoad(request, token, first)).status()).toBe(201);
      await uiLogin(page, "TECHNICIAN");
      await page.getByRole("button", { name: "Load pallet" }).click();
      const dlg = page.getByRole("dialog", { name: "Load pallet" });
      const other = palletBody(b);
      await dlg.getByLabel("Pallet number").fill(other.pallet_number);
      await dlg.getByLabel("Barcode").fill(first.barcode);
      await dlg.getByLabel("Item / product name").fill("x");
      await dlg.getByLabel("Quantity").fill("1");
      await dlg.getByLabel("Destination location").selectOption(b);
      await dlg.getByRole("button", { name: "Load", exact: true }).click();
      await expect(dlg).toContainText("already has this barcode");
      await expect(page.getByTestId(`cell-${b}`)).toHaveAttribute("data-state", "free");
    } finally {
      await apiUnload(request, token, a);
    }
  });

  test("API validation: A1, off-grid and non-positive quantity are rejected", async ({ request }) => {
    const token = await apiToken(request, "TECHNICIAN");
    const [loc] = await freeCells(request, token);
    for (const bad of [{ location: "A1" }, { location: "Z9" }, { quantity: 0 }, { quantity: -2 }]) {
      const r = await apiLoad(request, token, { ...palletBody(loc), ...bad });
      expect(r.status(), JSON.stringify(bad)).toBe(400);
    }
    expect((await apiUnload(request, token, loc)).status()).toBe(409); // still empty: nothing was created
  });
});

test.describe("roles and access control", () => {
  test("auditor sees dashboard and read-only map, with no stock controls", async ({ page }) => {
    await uiLogin(page, "AUDITOR");
    await expect(page.getByRole("button", { name: "Load pallet" })).toHaveCount(0);
    await page.getByTestId("cell-A1").click();
    await expect(page.getByRole("complementary", { name: "Location details" })).toContainText("transfer point");

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByTestId("history-table").locator("tbody tr")).toHaveCount(7);
    await expect(page.getByTestId("history-chart")).toBeVisible();
    const occ = Number(await page.getByTestId("stat-occupied").textContent());
    const free = Number(await page.getByTestId("stat-free").textContent());
    expect(occ + free).toBe(24);

    await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
    await page.goto("/users");
    await expect(page.getByRole("alert")).toContainText("do not have access");
  });

  test("technician cannot reach dashboard or users, and backend enforces it", async ({ page, request }) => {
    await uiLogin(page, "TECHNICIAN");
    await expect(page.getByRole("link", { name: "Dashboard" })).toHaveCount(0);
    await page.goto("/dashboard");
    await expect(page.getByRole("alert")).toContainText("do not have access");

    const t = await apiToken(request, "TECHNICIAN");
    expect((await request.get(`${API}/api/dashboard/`, { headers: { Authorization: `Token ${t}` } })).status()).toBe(403);
    expect((await request.get(`${API}/api/users/`, { headers: { Authorization: `Token ${t}` } })).status()).toBe(403);
  });

  test("backend rejects stock operations from an auditor token and anonymous requests", async ({ request }) => {
    const aud = await apiToken(request, "AUDITOR");
    const tech = await apiToken(request, "TECHNICIAN");
    const [loc] = await freeCells(request, tech);
    expect((await apiLoad(request, aud, palletBody(loc))).status()).toBe(403);
    expect((await apiUnload(request, aud, loc)).status()).toBe(403);
    expect((await request.get(`${API}/api/warehouse/map/`)).status()).toBe(401);
    // and nothing was created
    expect((await freeCells(request, tech)).includes(loc)).toBeTruthy();
  });

  test("login rejects bad credentials with a generic message", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("nobody");
    await page.getByLabel("Password").fill("wrong-password-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toContainText("Invalid username or password");
    await expect(page).toHaveURL(/\/login/);
  });

  test("shuttle page is visible to every role", async ({ page }) => {
    for (const role of ["AUDITOR", "TECHNICIAN", "ADMIN"] as const) {
      await uiLogin(page, role);
      await page.getByRole("link", { name: "Shuttle" }).click();
      await expect(page.getByTestId("shuttle-id")).not.toBeEmpty();
      await expect(page.getByTestId("shuttle-battery")).toContainText("%");
      await page.getByRole("button", { name: "Log out" }).click();
      await expect(page).toHaveURL(/\/login/);
    }
  });
});

test.describe("admin and multi-session", () => {
  test("admin creates a user who can log in, then removes their access", async ({ page, browser }) => {
    const name = `pw_user_${uid().toLowerCase()}`;
    const password = `Pw-${uid()}-secret`;
    await uiLogin(page, "ADMIN");
    await page.getByRole("link", { name: "Users" }).click();
    await page.getByRole("button", { name: "Create user" }).click();
    const dlg = page.getByRole("dialog", { name: "Create user" });
    await dlg.getByLabel("Username").fill(name);
    await dlg.getByLabel("Password").fill(password);
    await dlg.getByLabel("Role").selectOption("auditor");
    await dlg.getByRole("button", { name: "Create" }).click();
    await expect(page.getByTestId(`user-${name}`)).toBeVisible();

    const ctx = await browser.newContext();
    const other = await ctx.newPage();
    await other.goto("/login");
    await other.getByLabel("Username").fill(name);
    await other.getByLabel("Password").fill(password);
    await other.getByRole("button", { name: "Sign in" }).click();
    await expect(other.getByTestId("whoami")).toContainText("auditor");

    await page.getByTestId(`user-${name}`).getByRole("button", { name: "Remove access" }).click();
    await expect(page.getByTestId(`user-${name}`)).toContainText("Access removed");
    // the removed user's live session is revoked on the next request
    await other.reload();
    await expect(other).toHaveURL(/\/login/);
    await ctx.close();
  });

  test("a change made in one session appears in another within 5 seconds", async ({ browser, request }) => {
    const token = await apiToken(request, "TECHNICIAN");
    const [loc] = await freeCells(request, token);
    const ctx = await browser.newContext();
    const watcher = await ctx.newPage();
    try {
      await uiLogin(watcher, "AUDITOR");
      await expect(watcher.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "free");
      expect((await apiLoad(request, token, palletBody(loc))).status()).toBe(201);
      await expect(watcher.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "occupied", { timeout: 5_000 });
      expect((await apiUnload(request, token, loc)).status()).toBe(200);
      await expect(watcher.getByTestId(`cell-${loc}`)).toHaveAttribute("data-state", "free", { timeout: 5_000 });
    } finally {
      await apiUnload(request, token, loc);
      await ctx.close();
    }
  });
});
