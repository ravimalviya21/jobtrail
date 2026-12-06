import path from "node:path";
import { expect, test } from "@playwright/test";
import { waitForLink } from "./mailpit";

/**
 * Smoke test: sign up (with email confirmation) → create a resume → create an
 * application → drag it to Interviewing → see it on the dashboard.
 */
test("sign up, add a resume and an application, move it to Interviewing", async ({ page }) => {
  const id = Date.now().toString(36);
  const email = `e2e-${id}@example.com`;
  const company = `E2E Corp ${id}`;
  const role = "Platform Engineer";

  // 1. Sign up and confirm the email.
  await page.goto("/signup");
  await page.getByLabel("Name").fill("E2E Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-42");
  await page.getByLabel("Confirm password").fill("correct-horse-42");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  await page.goto(await waitForLink(email));
  await page.waitForURL("**/app");
  await expect(page.getByRole("heading", { name: /Hi, E2E/ })).toBeVisible();
  await expect(page.getByText("Get started", { exact: true })).toBeVisible();

  // 2. Upload a resume version (PDF) and make it the default.
  await page.goto("/app/resumes");
  await page.getByRole("button", { name: "Add your first resume" }).click();
  await page.getByLabel("Name").fill("Backend v1");
  await page.locator("#r-file").setInputFiles(path.join(__dirname, "fixtures", "resume.pdf"));
  await page.getByLabel(/Use as my default resume/).check();
  await page.getByRole("button", { name: "Add version" }).click();
  await page.waitForURL(/\/app\/resumes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Backend v1" })).toBeVisible();

  // 3. Create an application with a new company; the default resume is preselected.
  await page.goto("/app/applications");
  await page.getByRole("button", { name: "Add application" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Company" }).click();
  await page.getByPlaceholder("Search or type a new name…").fill(company);
  await page.getByRole("option", { name: `Create “${company}”` }).click();
  await dialog.getByLabel("Role").fill(role);
  await expect(dialog.getByRole("combobox", { name: "Resume version" })).toContainText(
    "Backend v1",
  );
  await dialog.getByRole("button", { name: "Add application" }).click();
  await page.waitForURL(/\/app\/applications\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: role })).toBeVisible();

  // 4. Drag the card from Wishlist to Interviewing on the pipeline.
  await page.goto("/app/pipeline");
  const card = page.getByRole("button", { name: new RegExp(`${company}: ${role}`) });
  const target = page.locator("section", {
    has: page.getByRole("heading", { name: "Interviewing", exact: true }),
  });
  await expect(card).toBeVisible();
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + from.height / 2, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 20 });
  await page.mouse.up();
  await expect(target.getByRole("button", { name: new RegExp(company) })).toBeVisible();
  await expect(page.getByText("Moved to Interviewing")).toBeVisible();

  // The move is persisted: reload and it's still there.
  await page.reload();
  await expect(
    page
      .locator("section", { has: page.getByRole("heading", { name: "Interviewing", exact: true }) })
      .getByRole("button", { name: new RegExp(company) }),
  ).toBeVisible();

  // 5. The dashboard shows it.
  await page.goto("/app");
  const activity = page.locator("li", { hasText: `${company} · ${role}` }).first();
  await expect(activity).toBeVisible();
  await expect(activity.getByText("Interviewing")).toBeVisible();
  await expect(page.getByText("Active").locator("..").locator("..")).toContainText("1");
});
