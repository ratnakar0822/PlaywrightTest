import { test, expect } from "@playwright/test";

// Intentionally imperfect example used to demonstrate the reviewer's findings.
test("test", async ({ page }) => {
  const password = "SuperSecret123";
  await page.goto("https://demo.example.com/login");
  await page.locator("#username").fill("admin");
  await page.locator("#password").fill(password);
  await page.locator("//button[@type='submit']").click({ force: true });
  await page.waitForTimeout(3000);
  await page.waitForLoadState("networkidle");
  if (await page.$(".error")) {
    console.log("login failed");
  }
  expect(await page.title()).toBe("Dashboard");
});
