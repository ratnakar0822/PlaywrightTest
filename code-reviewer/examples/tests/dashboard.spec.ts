import { test, expect } from "@playwright/test";

test.describe("Dashboard", () => {
  // A test with no assertion at all.
  test("opens tasks", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "Tasks" }).click();
  });

  // A well-written test that should produce no findings.
  test("should create a task and show it in the list", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "Tasks" }).click();
    await page.getByRole("button", { name: "New task" }).click();
    await page.getByLabel("Summary").fill("Website for demo day");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Website for demo day")).toBeVisible();
  });
});
