import React from "react";
import {beforeEach,afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import { CreativeDesk,Director } from "@/components/studio/CreativeDesk";
import { CommandPalette } from "@/components/studio/CommandPalette";
import { emptyWorkspace } from "@/lib/workspace";
import { qualityReport } from "@/lib/canvas-tools";

beforeEach(()=>{
  const saved=new Map<string,string>();
  vi.stubGlobal("localStorage",{getItem:(key:string)=>saved.get(key)??null,setItem:(k:string,v:string)=>saved.set(k,v)});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("Creative tools",()=>{
  it("builds a structured storyboard and executes ordered steps through the selected runner",()=>{
    const run=vi.fn();
    const save=vi.fn();
    render(<Director w={emptyWorkspace} assets={[]} save={save} status="Saved" run={run} provider="local"
      busy={false} remaining={1} ledger={[]} projectId="p" available ollama={false}/>);
    fireEvent.click(screen.getByText("Storyboard"));
    fireEvent.change(screen.getByLabelText("Recurring character"),{target:{value:"A red fox"}});
    fireEvent.change(screen.getByLabelText(/Creative brief/),{target:{value:"Forest journey"}});
    fireEvent.click(screen.getByText("Run local plan"));
    expect(run.mock.calls[0][0]).toHaveLength(4);
    expect(run.mock.calls[0][0][0]).toContain("A red fox");
    expect(run.mock.calls[0][1]).toBe("16:9");
    fireEvent.change(screen.getByLabelText("Template name"),{target:{value:"Fox story"}});
    fireEvent.click(screen.getByText("Save steps"));
    expect(save.mock.calls[0][0].recipes[0].name).toBe("Fox story");
    expect(localStorage.getItem("go:brief:p")).toBe("Forest journey");
  });
  it("changes brand membership and creates collections",()=>{
    const save=vi.fn();
    render(<CreativeDesk w={emptyWorkspace} save={save} status="Saved" preview={vi.fn()} add={vi.fn()} notice={vi.fn()}
      assets={[{id:"a",title:"Hero",url:"/a.png",type:"image",createdAt:"",projectId:"p",conversationId:"c"}]}/>);
    fireEvent.click(screen.getByRole("button",{name:"Moodboard"}));
    expect(save).toHaveBeenCalledWith({mood:["a"]});
    fireEvent.change(screen.getByLabelText("Folder name"),{target:{value:"Launch"}});
    fireEvent.click(screen.getByText("Create folder"));
    expect(save).toHaveBeenCalledWith({folders:[{name:"Launch",assets:[]}]});
  });
  it("opens a conversation by matching body text through the command palette",()=>{
    const open=vi.fn();
    render(<CommandPalette open onClose={vi.fn()} onNavigate={vi.fn()} onNewChat={vi.fn()} onChangeTheme={vi.fn()}
      onRunSkill={vi.fn()} skills={[]} entries={[{label:"Session one",terms:"orchids",group:"Conversations",id:"s",run:open}]}/>);
    fireEvent.change(screen.getByLabelText(/Search commands/),{target:{value:"orchid"}});
    fireEvent.click(screen.getByText("Session one"));
    expect(open).toHaveBeenCalledOnce();
  });
  it("flags blank and low-contrast output",()=>{
    expect(qualityReport(new Uint8ClampedArray(4),800,800)).toContain("No opaque");
    expect(qualityReport(Uint8ClampedArray.of(40,40,40,255),200,200)).toContain("Low tonal contrast");
  });
});
