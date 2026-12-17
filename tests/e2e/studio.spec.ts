import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1536, height: 864 },
  { width: 1366, height: 768 },
  { width: 1280, height: 800 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

test.describe("GoStudio Creative AI — Redesigned Studio E2E", () => {
  test("verifies Home, borderless Chat, all 4 themes, all workspaces, and captures redesign screenshots", async ({
    page,
  }, testInfo) => {
    const isMobile = testInfo.project.name === "mobile-chrome";

    const navTo = async (label: string) => {
      if (isMobile) {
        await page.getByRole("button", { name: "Open navigation menu" }).click();
        await page.waitForTimeout(250);
      }
      await page.getByRole("button", { name: label, exact: true }).click();
    };

    const reset=await page.request.patch("/api/settings",{headers:{origin:new URL(testInfo.project.use.baseURL!).origin},data:{theme:"dark",providerMode:"local"}});
    expect(reset.ok()).toBe(true);
    await page.goto("/");

    // 1. Dedicated Home Screen & provider-specific model selection
    await expect(page.getByRole("heading", { name: /Direct your next/i })).toBeVisible();
    await expect(page.getByLabel("Home creative prompt")).toBeVisible();
    await expect(page.locator("header")).not.toContainText("$");

    const homeModelSelect = page.getByLabel("Home model selector");
    await expect(homeModelSelect).toContainText(/Ollama|Local Planner/i);
    await page.getByRole("button", { name: "Switch execution provider mode" }).click();
    await expect(homeModelSelect).toContainText(/FLUX/i);
    await page.getByRole("button", { name: "Switch execution provider mode" }).click();
    await expect(homeModelSelect).toContainText(/Ollama|Local Planner/i);

    if (!isMobile) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.screenshot({ path: testInfo.outputPath("redesign-home-dark.png") });
    }

    // 2. All 4 Themes on Home
    const themeBtn = page.getByRole("button", { name: "Switch studio theme" });
    await themeBtn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    if (!isMobile) {
      await page.screenshot({ path: testInfo.outputPath("redesign-home-light.png") });
    }

    await themeBtn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "aurora");
    if (!isMobile) {
      await page.screenshot({ path: testInfo.outputPath("redesign-home-aurora.png") });
    }

    await themeBtn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "neon");
    if (!isMobile) {
      await page.screenshot({ path: testInfo.outputPath("redesign-home-neon.png") });
    }

    await themeBtn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // 3. Navigate to Chat, test SSRF URL block, and run Local / Free Mode prompt
    await navTo("New Chat");
    await expect(page.getByRole("heading", { name: /Begin a creative dialogue/i })).toBeVisible();

    await page.getByRole("button", { name: "Attach HTTPS reference URL" }).click();
    await page.getByLabel("External HTTPS reference URL").fill("http://127.0.0.1:8080/internal.png");
    await page.getByRole("button", { name: "Attach URL" }).click();
    await expect(page.getByText(/Only HTTPS URLs|blocked/i)).toBeVisible();
    await page.getByRole("button", { name: "Attach HTTPS reference URL" }).click();

    await page.getByLabel("Creative prompt input").fill(
      "Plan a 3-shot minimalist editorial shoot for ceramic coffee vessels"
    );
    await page.getByRole("button", { name: "Send prompt" }).click();

    await expect(page.getByText(/Local •/i).first()).toBeVisible({ timeout: 25000 });
    await expect(page.getByText("Done").first()).toBeVisible({ timeout: 30000 });

    if (!isMobile) {
      await page.screenshot({ path: testInfo.outputPath("redesign-chat.png") });
    } else {
      await page.screenshot({ path: testInfo.outputPath("redesign-mobile.png") });
    }

    // 4. Image Studio, Video Studio, Library, Skills, Projects, Queue, Settings
    await navTo("Image");
    await expect(page.getByRole("heading", { name: "Image Studio" })).toBeVisible();
    if (!isMobile) {
      await page.screenshot({ path: testInfo.outputPath("redesign-image.png") });
    }

    await navTo("Video");
    await expect(page.getByRole("heading", { name: "Video Studio" })).toBeVisible();
    if (!isMobile) {
      await page.screenshot({ path: testInfo.outputPath("redesign-video.png") });
    }

    await navTo("Library");
    await expect(page.getByRole("heading", { name: "Media Library" })).toBeVisible();
    if (!isMobile) {
      await page.screenshot({ path: testInfo.outputPath("redesign-library.png") });
    }

    await navTo("Skills");
    await expect(page.getByRole("heading", { name: /Saved Skills/i })).toBeVisible();

    await navTo("Projects");
    await expect(page.getByRole("heading", { name: /Creative Projects/i })).toBeVisible();

    await navTo("Queue");
    await expect(page.getByRole("heading", { name: /Generation Queue/i })).toBeVisible();

    await navTo("Settings");
    await expect(page.getByRole("heading", { name: /Provider & Authentication Status/i })).toBeVisible();
    if (!isMobile) {
      await page.screenshot({ path: testInfo.outputPath("redesign-settings.png") });
    }

    // 5. Command Palette + History Drawer on desktop
    if (!isMobile) {
      await page.keyboard.press("Control+k");
      await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Toggle history drawer" }).click();
      await expect(page.getByLabel("Conversation history drawer")).toBeVisible();
    }
  });

  test("verifies responsive layout across all 6 viewports without overflow", async ({ page }, testInfo) => {
    if (testInfo.project.name === "mobile-chrome") {
      await page.goto("/");
      await expect(page.getByLabel("Home creative prompt")).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
      return;
    }
    await page.goto("/");

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await expect(page.getByRole("heading", { name: /Direct your next/i })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflow, `Overflow detected at ${vp.width}x${vp.height}`).toBe(false);
    }
  });
});
