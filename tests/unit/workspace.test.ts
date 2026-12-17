// @vitest-environment node
import {describe,it,expect} from "vitest";
import { packZip } from "@/lib/asset-zip";
import { cropSize, healBox, keyEdges } from "@/lib/canvas-tools";
import { emptyWorkspace,workspaceSchema,brandNotes,studios,buildSteps,reviewBrief } from "@/lib/workspace";

describe("Creative workspace",()=>{
  it("exports valid ZIP header, payload, CRC and directory offsets",async()=>{
    const bytes=new TextEncoder().encode("123456789");
    const blob=packZip([{name:"a.png",bytes},{name:"b.png",bytes}]);
    const buf=Buffer.from(await blob.arrayBuffer());
    expect(buf.readUInt32LE(0)).toBe(0x04034b50);
    expect(buf.readUInt32LE(14)).toBe(0xcbf43926);
    expect(buf.subarray(35,44).toString()).toBe("123456789");
    const directory=buf.readUInt32LE(buf.length-6);
    expect(buf.readUInt32LE(directory)).toBe(0x02014b50);
    expect(buf.readUInt32LE(directory+51+42)).toBe(44);
    expect(buf.readUInt16LE(buf.length-12)).toBe(2);
  });
  it("keys connected edges without removing enclosed matching details",()=>{
    const rgba=new Uint8ClampedArray(5*5*4).fill(255);
    for(const p of [7,11,13,17])rgba[p*4]=0;
    keyEdges(rgba,5,5,"#ffffff",10);
    expect(rgba[3]).toBe(0);
    expect(rgba[12*4+3]).toBe(255);
    expect(rgba[7*4+3]).toBe(255);
  });
  it("heals a selected area and computes centred crops",()=>{
    const rgba=new Uint8ClampedArray(25*4).fill(255);
    rgba[48]=0;
    healBox(rgba,5,5,{start:{x:.5,y:.5},end:{x:.4,y:.4}});
    expect(rgba[48]).toBe(255);
    expect(cropSize(1920,1080,"1:1")).toEqual([1080,1080]);
    expect(cropSize(1920,1080,"9:16")).toEqual([608,1080]);
  });
  it("includes brand notes and validates template limits",()=>{
    const kit={...emptyWorkspace,colors:"#ff0088",fonts:"Inter",guidelines:"Keep the mark clear"};
    expect(brandNotes(kit,[])).toContain("Inter");
    expect(workspaceSchema.safeParse({...kit,guidelines:"x".repeat(2001)}).success).toBe(false);
  });
  it("turns editable templates into ordered prompts with composition suggestions",()=>{
    for(const steps of Object.values(studios)){
      const parts=buildSteps("Mug",steps.join("\n"),"9:16");
      expect(parts).toHaveLength(steps.length);
      expect(parts[1]).toContain("Frame 2: "+steps[1]);
      expect(parts[0]).toContain("9:16");
    }
    expect(reviewBrief("Mug","9:16").join(" ")).toContain("mobile");
  });
});
