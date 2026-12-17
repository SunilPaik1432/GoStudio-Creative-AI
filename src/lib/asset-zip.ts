import type { GeneratedArtifact } from "./types/studio";

const table = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ ((i & 1) ? 0xedb88320 : 0);
  return i;
});

// Store media without recompression. ZIP32, UTF-8, no data descriptors.
export function packZip(files: { name: string; bytes: Uint8Array<ArrayBuffer> }[]) {
  if (!files.length || files.length > 65535) throw new Error("Select 1 to 65535 files.");
  const parts: BlobPart[] = [], index: BlobPart[] = [];
  let offset = 0, size = 0;
  for (const file of files) {
    const name = new TextEncoder().encode(file.name.replace(/[/\\:\x00-\x1f]/g,"_").slice(0,160));
    const bytes = file.bytes;
    let crc = -1;
    for (const byte of bytes) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0,0x04034b50,true);
    header.setUint16(4,20,true);
    header.setUint16(6,0x800,true);
    header.setUint16(12,33,true);
    header.setUint32(14,~crc,true);
    header.setUint32(18,bytes.length,true);
    header.setUint32(22,bytes.length,true);
    header.setUint16(26,name.length,true);
    parts.push(header.buffer,name,bytes);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0,0x02014b50,true);
    entry.setUint16(4,20,true);
    new Uint8Array(entry.buffer,6,26).set(new Uint8Array(header.buffer,4));
    entry.setUint32(42,offset,true);
    index.push(entry.buffer,name);
    size += 46 + name.length;
    offset += 30 + name.length + bytes.length;
    if (offset + size > 0xffffffff) throw new Error("Archive exceeds ZIP32 limit.");
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,files.length,true);
  end.setUint16(10,files.length,true);
  end.setUint32(12,size,true);
  end.setUint32(16,offset,true);
  return new Blob([...parts,...index,end.buffer], {type:"application/zip"});
}

export async function exportAssets(assets: GeneratedArtifact[]) {
  const files = [];
  let total = 0;
  for (const asset of assets) {
    const res = await fetch(asset.url, { credentials:"same-origin" });
    if (!res.ok) throw new Error("Asset unavailable: " + asset.title);
    const bytes = new Uint8Array(await res.arrayBuffer());
    total += bytes.length;
    if (total > 256 * 1024 ** 2) throw new Error("Export smaller collections under 256 MB.");
    const ext = (asset.mimeType || res.headers.get("content-type"))?.split("/")[1]?.match(/^\w+/)?.[0] || "bin";
    files.push({name: (files.length+1) + "-" + asset.title.slice(0,90) + "." + ext, bytes});
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(packZip(files));
  link.download = "go-studio.zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),30000);
}
