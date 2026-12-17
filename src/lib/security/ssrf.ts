const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;

  const [a, b] = nums;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmark
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isBlockedIPv6(host: string): boolean {
  const normalized = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (!normalized.includes(":")) return false;
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("fe80:") || normalized.startsWith("fe80")) return true; // link-local
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA fc00::/7
  if (normalized.startsWith("::ffff:")) {
    const mappedV4 = normalized.slice("::ffff:".length);
    if (isPrivateOrReservedIPv4(mappedV4)) return true;
  }
  return false;
}

export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  reason?: string;
}

/**
 * Validates user-supplied external reference URLs to mitigate SSRF and XSS/protocol injection.
 * Only HTTPS public hostnames are accepted; loopback, private CIDRs, metadata endpoints,
 * credentials-in-URL, and internal TLDs are rejected.
 */
export function validateSafeReferenceUrl(rawUrl: string): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: "URL cannot be empty." };
  }
  if (trimmed.length > 2048) {
    return { valid: false, reason: "URL exceeds maximum length of 2048 characters." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: "Malformed URL." };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, reason: "Only HTTPS URLs are permitted for external references." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: "Embedded credentials in URLs are not permitted." };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/,"");
  if (!hostname.includes(".") || hostname.includes(":") || parsed.port) return {valid:false,reason:"Only standard HTTPS hostnames are supported."};
  if (!hostname) {
    return { valid: false, reason: "URL must contain a valid hostname." };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localhost")
  ) {
    return { valid: false, reason: "Internal or local hostnames are blocked." };
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) && isPrivateOrReservedIPv4(hostname)) {
    return { valid: false, reason: "Private or reserved IPv4 addresses are blocked." };
  }

  if (/^\d+$/.test(hostname) || /^0x[0-9a-f]+$/i.test(hostname)) {
    return { valid: false, reason: "Numeric or hexadecimal IP literals are blocked." };
  }

  if (isBlockedIPv6(hostname)) {
    return { valid: false, reason: "Private or loopback IPv6 addresses are blocked." };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export function sanitizeDisplayUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "blob:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
