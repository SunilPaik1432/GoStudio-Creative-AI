import { NextResponse } from "next/server";
import { MODEL_CATALOG } from "@/lib/catalog/models";
import { getServerFalClient } from "@/lib/fal/client";
import { hasFalKey } from "@/lib/security/env";

export async function GET() {
  if (!hasFalKey()) {
    return NextResponse.json({
      falConfigured: false,
      source: "local-catalog",
      agentModels: MODEL_CATALOG.map((m) => ({
        id: m.id,
        label: m.name,
        modality: m.modality,
        capabilities: m.capabilities,
      })),
      skills: [],
    });
  }

  try {
    const fal = getServerFalClient();
    const [agentModels, skills] = await Promise.all([
      fal.agent.models.listAgentModels().catch(() => []),
      fal.agent.skills.list().catch(() => []),
    ]);

    return NextResponse.json({
      falConfigured: true,
      source: "fal-agent-sdk",
      agentModels,
      skills: skills.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        origin: s.origin,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      {
        falConfigured: true,
        source: "fallback-on-error",
        error: err instanceof Error ? err.message : "Failed to query fal Agent capabilities",
        agentModels: MODEL_CATALOG,
        skills: [],
      },
      { status: 200 }
    );
  }
}
