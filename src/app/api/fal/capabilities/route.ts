import { MODEL_CATALOG } from "@/lib/catalog/models";
import { hasFalKey } from "@/lib/security/env";

export function GET() {
  return Response.json({ falConfigured: hasFalKey(), source: "local-catalog",
    agentModels: MODEL_CATALOG.filter(m => m.modality === "image"), skills: [] });
}
