// Run against a local production server. Never read the fal credential here.
const [mode, ...args] = process.argv.slice(2);
const edit = mode === "edit";
if (!["generate", "edit"].includes(mode) || args[0] !== "--live" ||
    args.length !== (edit ? 2 : 1) || (edit && !/^https:\/\//.test(args[1]))) {
  console.error("Use generate --live or edit --live <public-https-image-url>. One paid attempt.");
  process.exit(2);
}
const origin = "http://localhost:3000";
const headers = { "Content-Type": "application/json", Origin: origin };
if (process.env.REVIEWER_USER && process.env.REVIEWER_PASSWORD) {
  headers.Authorization = "Basic " + Buffer.from(process.env.REVIEWER_USER + ":" + process.env.REVIEWER_PASSWORD).toString("base64");
}
const response = await fetch(origin + "/api/agent/stream", {
  method: "POST", headers, redirect: "error",
  body: JSON.stringify({
    conversationId: "smoke-" + crypto.randomUUID(), providerMode: "fal", modality: "image",
    modelId: edit ? "google/nano-banana-2.1/edit" : "fal-ai/flux/schnell",
    prompt: edit ? "Change the background to pale blue." : "One small blue ceramic cup on white",
    referenceUrls: edit ? [args[1]] : [], approvedByUser: true,
  }),
});
if (!response.ok) throw new Error("Studio HTTP " + response.status);
const events = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
const snapshot = events.findLast(e => e.snapshot)?.snapshot;
if (snapshot?.status !== "completed" || snapshot.artifacts?.[0]?.type !== "image") {
  throw new Error("No image. Inspect Studio and billing before retrying.");
}
console.log("Image saved in Studio", snapshot.modelUsed);
