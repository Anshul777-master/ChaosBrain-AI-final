import { useRef, useState } from "react";
import InfraGraph from "../components/graph/InfraGraph";
import type { Infrastructure, GraphNode, GraphEdge, SimulationResult } from "../types";
import { graphApi } from "../api/graph";

export default function InfrastructurePage({infra, setInfra, sim}:{infra:Infrastructure|null; setInfra:(i:Infrastructure)=>void; sim:SimulationResult|null}) {
  const [draft, setDraft] = useState<Infrastructure|null>(infra);
  const fileRef = useRef<HTMLInputElement>(null);
  if(!infra) return <div>Loading...</div>;
  const cur = draft || infra;

  const sync = (nodes:GraphNode[], edges:GraphEdge[]) => setDraft({...cur, nodes, edges});
  const save = async () => { const d=draft||infra; const saved = await graphApi.update(infra.id, {name:d.name,description:d.description,nodes:d.nodes,edges:d.edges}); setInfra(saved); setDraft(saved); };
  const addNode = () => { const k=`node-${Date.now()}`; const n:GraphNode={node_key:k,name:"New Service",type:"backend",status:"healthy",criticality:2,x:120+Math.random()*200,y:120+Math.random()*200,metadata:{}}; setDraft({...cur,nodes:[...cur.nodes,n]}); };
  const removeSelected = () => { const name=prompt("Node key to remove?"); if(!name) return; setDraft({...cur,nodes:cur.nodes.filter(n=>n.node_key!==name), edges:cur.edges.filter(e=>e.source_key!==name&&e.target_key!==name)}); };
  const exportJson = async () => { const data = await graphApi.export(infra.id); const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}); const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=`infrastructure-${infra.id}.json`; a.click(); };
  const importJson = async (file:File) => { const txt=await file.text(); const payload=JSON.parse(txt); const imported=await graphApi.import({name:payload.name||"Imported",description:payload.description||"",nodes:payload.nodes,edges:payload.edges}); setInfra(imported); setDraft(imported); };

  return <div className="space-y-4">
    <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Infrastructure Graph</h1>
      <div className="flex gap-2">
        <button className="btn-secondary" onClick={addNode}>Add Node</button>
        <button className="btn-secondary" onClick={removeSelected}>Remove Node</button>
        <button className="btn-secondary" onClick={exportJson}>Export</button>
        <button className="btn-secondary" onClick={()=>fileRef.current?.click()}>Import</button>
        <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={e=>{const f=e.target.files?.[0]; if(f) importJson(f);}}/>
        <button className="btn" onClick={save}>Save Graph</button>
      </div>
    </div>
    <div className="grid grid-cols-[1fr_320px] gap-4">
      <InfraGraph infra={cur} simulation={sim} onChange={sync} />
      <div className="card p-4 space-y-3">
        <div className="font-medium">Graph Details</div>
        <label className="block"><span className="label">Name</span><input className="input" value={cur.name} onChange={e=>setDraft({...cur,name:e.target.value})}/></label>
        <label className="block"><span className="label">Description</span><textarea className="input" value={cur.description} onChange={e=>setDraft({...cur,description:e.target.value})}/></label>
        <div className="text-sm text-slate-400">Nodes: {cur.nodes.length} · Edges: {cur.edges.length}</div>
        <div className="text-xs text-slate-500">Tip: drag nodes to reposition; drag from node handle to connect; use Save Graph to persist.</div>
        <div className="border-t border-slate-800 pt-3">
          <div className="label mb-2">Nodes</div>
          <div className="max-h-64 overflow-auto space-y-2">
            {cur.nodes.map(n=><div key={n.node_key} className="bg-panel2 p-2 rounded text-xs">
              <div className="font-medium">{n.name} <span className="text-slate-500">({n.node_key})</span></div>
              <div className="text-slate-400">{n.type} · {n.status} · criticality {n.criticality}</div>
            </div>)}
          </div>
        </div>
      </div>
    </div>
  </div>;
}
