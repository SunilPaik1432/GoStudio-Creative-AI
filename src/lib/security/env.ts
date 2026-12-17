import {createHash} from "node:crypto";
import { z } from "zod";
import path from "node:path";

const EnvSchema = z.object({
  FAL_KEY: z.string().trim().optional(),
  FAL_AGENT_ENDPOINT: z.string().url().optional(),
  GOSTUDIO_MAX_DAILY_SPEND_USD: z.coerce.number().min(0).max(1000).optional(),
  GOSTUDIO_MAX_SESSION_SPEND_USD: z.coerce.number().min(0).max(1000).default(10),
  GOSTUDIO_APPROVAL_THRESHOLD_USD: z.coerce.number().min(0).max(100).default(0.25),
  GOSTUDIO_MAX_GENERATIONS_PER_MINUTE: z.coerce.number().int().min(1).max(120).default(12),
  GOSTUDIO_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(5000).max(300000).default(60000),
  GOSTUDIO_DATA_DIR: z.string().trim().min(1).default(".data"),
});

export type ServerEnv = z.infer<typeof EnvSchema>;

export function getServerEnv(): ServerEnv {
  const parsed = EnvSchema.safeParse({
    FAL_KEY: process.env.FAL_KEY || undefined,
    FAL_AGENT_ENDPOINT: process.env.FAL_AGENT_ENDPOINT || undefined,
    GOSTUDIO_MAX_DAILY_SPEND_USD: process.env.GOSTUDIO_MAX_DAILY_SPEND_USD || undefined,
    GOSTUDIO_MAX_SESSION_SPEND_USD: process.env.GOSTUDIO_MAX_SESSION_SPEND_USD,
    GOSTUDIO_APPROVAL_THRESHOLD_USD: process.env.GOSTUDIO_APPROVAL_THRESHOLD_USD,
    GOSTUDIO_MAX_GENERATIONS_PER_MINUTE: process.env.GOSTUDIO_MAX_GENERATIONS_PER_MINUTE,
    GOSTUDIO_REQUEST_TIMEOUT_MS: process.env.GOSTUDIO_REQUEST_TIMEOUT_MS,
    GOSTUDIO_DATA_DIR: process.env.GOSTUDIO_DATA_DIR,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration: ${parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    );
  }

  return parsed.data;
}

export function hasFalKey(): boolean {
  const key = process.env.FAL_KEY?.trim();
  return Boolean(key && key.length >= 8);
}

export function isPaidGenerationDisabled(): boolean {
  return process.env.GOSTUDIO_DISABLE_PAID_GENERATION?.trim().toLowerCase() === "true";
}

export function reviewerScope(){
  const user=process.env.REVIEWER_USER;
  return user ? createHash("sha256").update(user).digest("hex") : "";
}

export function getDataDir(): string {
  const env = getServerEnv();
  const root=path.isAbsolute(env.GOSTUDIO_DATA_DIR)
    ? env.GOSTUDIO_DATA_DIR
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), env.GOSTUDIO_DATA_DIR);
  const scope=reviewerScope();
  return scope?path.join(root,"reviewers",scope):root;
}

export interface PublicRuntimeStatus {
  falConfigured: boolean;
  paidGenerationDisabled: boolean;
  mode: "live" | "unconfigured";
  maxSessionSpendUsd: number;
  approvalThresholdUsd: number;
  maxGenerationsPerMinute: number;
  requestTimeoutMs: number;
}

export function getPublicRuntimeStatus(): PublicRuntimeStatus {
  const env = getServerEnv();
  const configured = hasFalKey();
  return {
    falConfigured: configured,
    paidGenerationDisabled: isPaidGenerationDisabled(),
    mode: configured ? "live" : "unconfigured",
    maxSessionSpendUsd: env.GOSTUDIO_MAX_SESSION_SPEND_USD,
    approvalThresholdUsd: env.GOSTUDIO_APPROVAL_THRESHOLD_USD,
    maxGenerationsPerMinute: env.GOSTUDIO_MAX_GENERATIONS_PER_MINUTE,
    requestTimeoutMs: env.GOSTUDIO_REQUEST_TIMEOUT_MS,
  };
}
