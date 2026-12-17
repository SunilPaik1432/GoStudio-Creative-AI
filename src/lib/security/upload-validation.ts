export type MediaKind = "image" | "video" | "audio";

export const ALLOWED_MIME_TYPES: Record<MediaKind, readonly string[]> = {
  image: ["image/png", "image/jpeg", "image/webp", "image/gif"],
  video: ["video/mp4", "video/webm", "video/quicktime"],
  audio: ["audio/mpeg", "audio/wav", "audio/ogg"],
};

export const MAX_FILE_SIZE_BYTES: Record<MediaKind, number> = {
  image: 15 * 1024 * 1024, // 15 MB
  video: 100 * 1024 * 1024, // 100 MB
  audio: 25 * 1024 * 1024, // 25 MB
};

export function inferMediaKind(mimeType: string): MediaKind | null {
  const normalized = mimeType.toLowerCase().split(";")[0].trim();
  for (const kind of Object.keys(ALLOWED_MIME_TYPES) as MediaKind[]) {
    if (ALLOWED_MIME_TYPES[kind].includes(normalized)) {
      return kind;
    }
  }
  return null;
}

export function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "upload";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
  return (cleaned || "upload").slice(0, 120);
}

/**
 * Verifies leading file magic bytes against declared MIME type to block spoofed payloads.
 */
export function verifyMagicBytes(buffer: Uint8Array, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  const normalized = mimeType.toLowerCase().split(";")[0].trim();

  switch (normalized) {
    case "image/png":
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 && buffer[4]===13 && buffer[5]===10 && buffer[6]===26 && buffer[7]===10
      );
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/gif":
      return (
        buffer[0] === 0x47 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x38
      );
    case "image/webp":
      return (
        buffer.length >= 12 &&
        buffer[0] === 0x52 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x46 &&
        buffer[8] === 0x57 &&
        buffer[9] === 0x45 &&
        buffer[10] === 0x42 &&
        buffer[11] === 0x50
      );
    case "video/mp4":
    case "video/quicktime":
      // ISO Base Media File Format: 'ftyp' at bytes 4..7
      return (
        buffer.length >= 8 &&
        buffer[4] === 0x66 &&
        buffer[5] === 0x74 &&
        buffer[6] === 0x79 &&
        buffer[7] === 0x70
      );
    case "video/webm":
      // EBML header: 1A 45 DF A3
      return (
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3
      );
    case "audio/wav":
      return (
        buffer.length >= 12 &&
        buffer[0] === 0x52 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x46 &&
        buffer[8] === 0x57 &&
        buffer[9] === 0x41 &&
        buffer[10] === 0x56 &&
        buffer[11] === 0x45
      );
    case "audio/ogg":
      return (
        buffer[0] === 0x4f &&
        buffer[1] === 0x67 &&
        buffer[2] === 0x67 &&
        buffer[3] === 0x53
      );
    case "audio/mpeg":
      return (
        (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) || // ID3
        (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) // MPEG frame sync
      );
    default:
      return false;
  }
}

export interface UploadValidationResult {
  valid: boolean;
  kind?: MediaKind;
  safeName?: string;
  reason?: string;
}

export function validateUploadedMedia(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  bytes: Uint8Array;
}): UploadValidationResult {
  const kind = inferMediaKind(params.mimeType);
  if (!kind) {
    return {
      valid: false,
      reason: `Unsupported media type "${params.mimeType}". Allowed: PNG, JPEG, WEBP, GIF, MP4, WebM, MOV, MP3, WAV, OGG.`,
    };
  }

  if (params.sizeBytes <= 0) {
    return { valid: false, reason: "Uploaded file is empty." };
  }

  const extensions:Record<string,string[]> = {
    "image/png":["png"],"image/jpeg":["jpg","jpeg"],"image/webp":["webp"],"image/gif":["gif"],
    "video/mp4":["mp4"],"video/quicktime":["mov"],"video/webm":["webm"],
    "audio/wav":["wav"],"audio/mpeg":["mp3"],"audio/ogg":["ogg"]
  };
  const extension=params.fileName.split(".").pop()?.toLowerCase()??"";
  if(!extensions[params.mimeType.toLowerCase()]?.includes(extension))
    return {valid:false,reason:"File extension does not match its media type."};

  const maxBytes = MAX_FILE_SIZE_BYTES[kind];
  if (params.sizeBytes > maxBytes) {
    return {
      valid: false,
      reason: `${kind} exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }

  if (params.sizeBytes!==params.bytes.byteLength || !verifyMagicBytes(params.bytes, params.mimeType)) {
    return {
      valid: false,
      reason: "File contents do not match the declared media MIME type.",
    };
  }

  return {
    valid: true,
    kind,
    safeName: sanitizeFileName(params.fileName),
  };
}
