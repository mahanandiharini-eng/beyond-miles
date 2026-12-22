import { chromium } from "playwright-core";
import { createServer } from "vite";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { unlink } from "node:fs/promises";
const file = "smoke-" + randomUUID() + ".db";
const backend = spawn(
  resolve("../backend/.venv/Scripts/python.exe"),
  [
    "-c",
    'from db import Base,engine; Base.metadata.create_all(engine); import uvicorn; uvicorn.run("app:app",port=8101,log_level="warning")',
  ],
  {
    cwd: "../backend",
    windowsHide: true,
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: "sqlite:///" + file,
      LIVE_DATA: "false",
      GEMINI_API_KEY: "",
      DISABLE_LOCAL_KEY: "1",
    },
  },
);
let browser, server;
try {
  server = await createServer({
    server: {
      port: 5181,
      strictPort: true,
      proxy: {
        "/api": { target: "http://127.0.0.1:8101", rewrite: (p) => p.slice(4) },
      },
    },
  });
  await server.listen();
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => console.error(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) console.error(r.status(), r.url());
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch("http://127.0.0.1:8101/health")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  const click = (text) => page.getByText(text, { exact: true }).first().click();
  await page.goto("http://localhost:5181/register");
  await page.evaluate(() => {
    window.SpeechRecognition = class {
      start() {
        const sentence = [
          { transcript: "Chennai to Jaipur for four days with two people" },
        ];
        sentence.isFinal = true;
        this.onresult({ results: [sentence] });
      }
      stop() {}
      abort() {}
    };
  });
  await page.locator("input[type=email]").fill(randomUUID() + "@example.org");
  await page.locator("input[type=password]").fill(randomUUID());
  await click("Register");
  await click("Speak your trip");
  if (
    (await page.locator("#prompt").inputValue()) !==
    "Chennai to Jaipur for four days with two people"
  )
    throw Error("Voice transcript missing");
  await click("Undo");
  if ((await page.locator("#prompt").inputValue()) !== "")
    throw Error("Voice undo failed");
  await page
    .locator("#prompt")
    .fill(
      "Delhi to Jaipur for 4 days, 2 people, ₹30k, train, history, 2027-05-01",
    );
  await click("Fill my trip");
  if ((await page.locator("form input").nth(3).inputValue()) !== "2027-05-04")
    throw Error("Incorrect trip dates");
  await click("Continue");
  await click("Continue");
  await click("Generate plan");
  await page.getByRole("button", { name: "Itinerary", exact: true }).click();
  await click("Autopilot");
  await click("Automation settings");
  await click("Save automations");
  await page.getByText("Automation settings saved").waitFor();
  await page.screenshot({ path: "dist/automation.png", fullPage: true });
  await click("Dashboard");
  await page.locator(".ticket").first().waitFor();
  await page.locator(".toast").waitFor({ state: "hidden" });
  await page.waitForTimeout(900);
  await page.screenshot({ path: "dist/dashboard.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 820 });
  await page.screenshot({ path: "dist/mobile.png" });
  await page.getByRole("button", { name: "Moonlight" }).click();
  await page.locator(".aurora").waitFor();
  await page.getByRole("button", { name: "Pause animations" }).click();
  const plane = page.locator(".jet");
  const paused = await plane.evaluate(
    (el) => getComputedStyle(el).animationPlayState,
  );
  if (paused !== "paused") throw Error("Animation pause failed");
  await page.getByRole("button", { name: "Play animations" }).click();
  await page.getByRole("button", { name: "Mountains" }).click();
  await page.locator(".balloon").first().waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".motionOff").waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("link", { name: /Photo scout/ }).click();
  await page.getByText("Wide frame", { exact: true }).waitFor();
  await page.getByRole("button", { name: /Food finder/ }).click();
  await page.getByText("Ask before ordering").waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: "dist/studio-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByRole("button", { name: /Budget coach/ }).click();
  await page.getByText("After reserve").waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: "dist/studio.png", fullPage: true });
  await page.getByRole("button", { name: "Itinerary", exact: true }).click();
  await click("Add activity");
  page.on("dialog", (dialog) => dialog.accept());
  await click("Approve & save version");
  await page.getByText("Saved", { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 820 });
  await click("Packing");
  await page.locator("input[type=checkbox]").first().click();
  await page.locator("input:checked").first().waitFor();
  await click("Reports");
  const download = page.waitForEvent("download");
  await click("Download Itinerary PDF");
  console.log("Browser smoke passed:", (await download).suggestedFilename());
} finally {
  await browser?.close();
  await server?.close();
  backend.kill();
  await new Promise((r) => setTimeout(r, 600));
  await unlink(resolve("../backend", file)).catch(() => {});
}
