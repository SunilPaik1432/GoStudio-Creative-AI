// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

afterEach(() => { vi.unstubAllEnvs(); });

it("requires a configured reviewer on pages and APIs and rejects foreign writes", () => {
  vi.stubEnv("NODE_ENV","production");
  vi.stubEnv("REVIEWER_USER","review");
  vi.stubEnv("REVIEWER_PASSWORD","");
  vi.stubEnv("REVIEWER_ORIGIN","https://studio.example");
  const url = "https://studio.example/api/studio";
  expect(proxy(new NextRequest(url)).status).toBe(503);
  const password = crypto.randomUUID();
  vi.stubEnv("REVIEWER_PASSWORD",password);
  expect(proxy(new NextRequest(url)).status).toBe(401);
  expect(proxy(new NextRequest("https://studio.example/")).status).toBe(401);
  const authorization = "Basic " + Buffer.from("review:"+password).toString("base64");
  const post = (origin:string) => proxy(new NextRequest(url,{method:"POST",headers:{authorization,origin}}));
  expect(post("https://unrelated.example").status).toBe(403);
  expect(post("https://studio.example").status).toBe(200);
});
