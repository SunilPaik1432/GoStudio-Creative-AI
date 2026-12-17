import {randomUUID} from "node:crypto";
import {defineConfig} from "@playwright/test";
import {tmpdir} from "node:os";
import path from "node:path";

process.env.GO_SMOKE_ISOLATED="true";
const username="smoke";
const password=process.env.GO_TEST_PASSWORD??=randomUUID();
export default defineConfig({
  testDir:"./tests/e2e",testMatch:"media-smoke.spec.ts",workers:1,timeout:90000,
  use:{httpCredentials:{username,password,origin:"http://127.0.0.1:14633"},baseURL:"http://127.0.0.1:14633",channel:"chrome"},
  webServer:{
    command:"node ./node_modules/next/dist/bin/next dev --webpack -H 127.0.0.1 -p 14633",
    url:"http://127.0.0.1:14633",timeout:120000,
    env:{REVIEWER_USER:username,REVIEWER_PASSWORD:password,REVIEWER_ORIGIN:"http://127.0.0.1:14633",GOSTUDIO_DATA_DIR:path.join(tmpdir(),"go-smoke-"+process.pid),GOSTUDIO_DISABLE_PAID_GENERATION:"true",
      NEXT_TELEMETRY_DISABLED:"1",GOSTUDIO_MEDIA_KEY:"",FAL_KEY:"",OLLAMA_BASE_URL:"http://127.0.0.1:1"}
  }
});
