"use client";
import {useState} from "react";

type Skill={id:string;name:string;body?:string;description:string;origin:string};
const blank={id:"new",name:"",body:"",description:"",origin:"user"};
export function AgentSkills({enabled,run}:{enabled:boolean;run:(name:string,brief:string)=>void}){
  const [list,setList]=useState<Skill[]>([]);
  const [edit,setEdit]=useState<Skill|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function request(method="GET",skill?:Skill){
    if(busy)return;
    setBusy(true);
    try{
      if(skill){
        const response=await fetch("/api/skills",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify({
          ...skill,remote:true,promptTemplate:skill.body,steps:["Apply saved instructions"],
        })});
        if(!response.ok)throw new Error((await response.json()).error);
        setEdit(null);
      }
      const res=await fetch("/api/skills",{cache:"no-store"});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error);
      setList(data.skills);setMessage(data.skills.length+" active provider skills");
    }catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
  }
  return <section className="creative-desk mx-auto max-w-5xl space-y-3 px-6 pt-6">
    <h3>fal Agent skills</h3>
    {!enabled&&<p>Choose fal Agent with a configured key to manage provider skills. Local recipes remain available below.</p>}
    <div className="flex flex-wrap gap-2">
      <button disabled={!enabled||busy} onClick={()=>void request()}>Load provider skills</button>
      <button disabled={!enabled||busy} onClick={()=>setEdit(blank)}>New provider skill</button>
    </div>
    <p role="status">{message}</p>
    {edit&&<form className="studio-surface space-y-2 rounded-2xl p-4" onSubmit={e=>{e.preventDefault();if(confirm("Save this skill to your fal account?"))void request("PATCH",edit);}}>
      <label>Name<input required maxLength={80} value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/></label>
      <label>Description<input required minLength={3} maxLength={300} value={edit.description} onChange={e=>setEdit({...edit,description:e.target.value})}/></label>
      <label>Instructions<textarea rows={6} required minLength={3} maxLength={2000} value={edit.body} onChange={e=>setEdit({...edit,body:e.target.value})}/></label>
      <button disabled={busy||!enabled} className="primary">Save to fal</button>{" "}<button type="button" onClick={()=>setEdit(null)}>Cancel</button>
    </form>}
    {list.map(s=><article key={s.id} className="studio-surface space-y-2 rounded-xl p-4">
      <strong>{s.name}</strong><p>{s.description}</p>
      <button disabled={!enabled||busy} onClick={()=>{const brief=prompt("Describe the image to create with "+s.name);if(brief?.trim())run(s.name,brief);}}>Run with Agent</button>
      {s.origin==="user"&&<> <button disabled={busy||!enabled} onClick={()=>setEdit(s)}>Edit</button>{" "}
        <button disabled={busy||!enabled} onClick={()=>{if(confirm("Remove "+s.name+" from your fal account?"))void request("DELETE",s);}}>Remove from fal</button></>}
    </article>)}
  </section>;
}
