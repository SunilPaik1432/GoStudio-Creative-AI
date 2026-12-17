import { describe, expect, it } from "vitest";
import { validateSafeReferenceUrl } from "@/lib/security/ssrf";
import { sanitizeFileName, validateUploadedMedia } from "@/lib/security/upload-validation";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { getPublicRuntimeStatus } from "@/lib/security/env";

describe("Security: SSRF Protection", () => {
  it("accepts valid HTTPS public media URLs", () => {
    const res = validateSafeReferenceUrl("https://v3b.fal.media/files/sample/image.png?w=1024");
    expect(res.valid).toBe(true);
    expect(res.normalizedUrl).toContain("https://v3b.fal.media/");
  });

  it.each([
    "http://example.com/image.png",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "https://localhost:3000/test.png",
    "https://127.0.0.1/secret",
    "https://169.254.169.254/latest/meta-data/",
    "https://10.0.0.5/internal.png",
    "https://192.168.1.10/cam.mp4",
    "https://172.16.4.2/asset.png",
    "https://[::1]/loopback.png",
    "https://[fe80::1]/link.png",
    "https://user:pass@example.com/img.png",
    "https://printer.local/scan.png",
    "https://service.internal/data.png",
    "https://2130706433/int-ip.png",
  ])("blocks unsafe URL: %s", (unsafeUrl) => {
    const res = validateSafeReferenceUrl(unsafeUrl);
    expect(res.valid).toBe(false);
  });
});

describe("Security: Upload Validation & Filename Sanitization", () => {
  it("accepts valid PNG magic bytes", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const res = validateUploadedMedia({
      fileName: "product.png",
      mimeType: "image/png",
      sizeBytes: pngBytes.length,
      bytes: pngBytes,
    });
    expect(res.valid).toBe(true);
    expect(res.kind).toBe("image");
  });

  it("rejects spoofed PNG containing HTML payload", () => {
    const htmlBytes = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const res = validateUploadedMedia({
      fileName: "evil.png",
      mimeType: "image/png",
      sizeBytes: htmlBytes.length,
      bytes: htmlBytes,
    });
    expect(res.valid).toBe(false);
    expect(res.reason).toContain("do not match");
  });

  it("rejects unsupported executable MIME types", () => {
    const bytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);
    const res = validateUploadedMedia({
      fileName: "payload.exe",
      mimeType: "application/x-msdownload",
      sizeBytes: bytes.length,
      bytes,
    });
    expect(res.valid).toBe(false);
  });

  it("sanitizes path traversal filenames", () => {
    expect(sanitizeFileName("../../etc/passwd.png")).toBe("passwd.png");
    expect(sanitizeFileName("...hidden file?.png")).toBe("hidden_file_.png");
  });
});

describe("Security: Rate Limiter & Public Env Isolation", () => {
  it("enforces sliding-window limits and resets after window", () => {
    const limiter = new SlidingWindowRateLimiter(2, 1000);
    expect(limiter.check("ip-1", 100).allowed).toBe(true);
    expect(limiter.check("ip-1", 200).allowed).toBe(true);
    const blocked = limiter.check("ip-1", 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(limiter.check("ip-1", 1200).allowed).toBe(true);
  });

  it("never leaks FAL_KEY in public runtime status", () => {
    const prev = process.env.FAL_KEY;
    const dummySecret = ["dummy", "token", "should", "never", "leak"].join("_");
    process.env.FAL_KEY = dummySecret;
    const status = getPublicRuntimeStatus();
    expect(JSON.stringify(status)).not.toContain(dummySecret);
    expect(status.falConfigured).toBe(true);
    process.env.FAL_KEY = prev;
  });
});

it("rejects HTML extensions even with valid PNG signatures",()=>{
  const bytes=Uint8Array.of(137,80,78,71,13,10,26,10);
  expect(validateUploadedMedia({fileName:"photo.html",mimeType:"image/png",sizeBytes:bytes.length,bytes}).valid).toBe(false);
});
