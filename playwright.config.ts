import {randomUUID} from "node:crypto";
import {tmpdir} from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const origin="http://127.0.0.1:14633";
const password=process.env.GO_TEST_PASSWORD??=randomUUID();
const username="qa-reviewer";
process.env.GO_SMOKE_ISOLATED="true";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: origin,
    httpCredentials:{username,password,origin},
    channel:process.platform==="win32"?"chrome":undefined,
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chrome",
      testIgnore:"media-smoke.spec.ts",
      use: { ...devices["Pixel 5"] },
    },
  ],
  webServer: {
    command: "node ./node_modules/next/dist/bin/next start -H 127.0.0.1 -p 14633",
    url: "http://127.0.0.1:14633",
    env:{REVIEWER_USER:username,REVIEWER_PASSWORD:password,REVIEWER_ORIGIN:origin,
      GOSTUDIO_DISABLE_PAID_GENERATION:"true",GOSTUDIO_DATA_DIR:path.join(tmpdir(),"go-release-"+randomUUID()),
      OLLAMA_BASE_URL:"http://127.0.0.1:1",FAL_KEY:"",GOSTUDIO_MEDIA_KEY:"",NEXT_TELEMETRY_DISABLED:"1"},
    reuseExistingServer:false,
    timeout: 120000,
  },
});
