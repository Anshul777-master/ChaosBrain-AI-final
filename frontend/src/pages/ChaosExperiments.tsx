import { useEffect, useState } from "react";
import { chaosApi } from "../api/actions";
import type { Infrastructure, SimulationResult } from "../types";
import InfraGraph from "../components/graph/InfraGraph";

export default function ChaosExperiments({infra, onSim}:{infra:Infrastructure|null; onSim:(s:SimulationResult)=>void}) {
  const [predefined,setPredefined]=useState<any[]>([]);
  const [target,setTarget]=useState("");
  const [type,setType]=useState("database_failure");
  const [severity,setSeverity]=useState(4);
  const [blastRadius,setBlastRadius]=useState(25);
  const [approvalRequired,setApprovalRequired]=useState(false);
  const [simulationApproved,setSimulationApproved]=useState(false);
  const [rollbackPlan,setRollbackPlan]=useState("Restore the target node to its previous healthy state and rerun the simulation.");
  const [running,setRunning]=useState(false);
  const [result,setResult]=useState<SimulationResult|null>(null);
  const [err,setErr]=useState("");
  useEffect(()=>{ chaosApi.predefined().then(setPredefined).catch(()=>{}); },[]);
  useEffect(()=>{ if(infra && !target && infra.nodes[0]) setTarget(infra.nodes.find(n=>n.type==="database")?.node_key || infra.nodes[0].node_key); },[infra,target]);
  if(!infra) return <div>Loading...</div>;
  const run = async () => { setRunning(true); setErr(""); try { const r=await chaosApi.simulate(infra.id,{experiment_type:type,target_node_key:target,severity,blast_radius_pct:blastRadius,approval_required:approvalRequired,rollback_plan:rollbackPlan,params:{simulation_approved:simulationApproved}}); setResult(r); onSim(r);} catch(e:any){ setErr(e?.response?.data?.detail||"Simulation failed"); } finally { setRunning(false);} };
  return <div className="space-y-4">
    <h1 className="text-2xl font-semibold">Chaos Experiments</h1>
    <div className="grid grid-cols-[360px_1fr] gap-4">
      <div className="card p-4 space-y-3">
        <label className="block"><span className="label">Target Node</span><select className="input" value={target} onChange={e=>setTarget(e.target.value)}>{infra.nodes.map(n=><option key={n.node_key} value={n.node_key}>{n.name} ({n.type})</option>)}</select></label>
        <label className="block"><span className="label">Failure Type</span><select className="input" value={type} onChange={e=>setType(e.target.value)}>
          {["server_failure","database_failure","network_latency","packet_loss","cpu_overload","memory_exhaustion","api_timeout","service_dependency_failure"].map(t=><option key={t} value={t}>{t}</option>)}
        </select></label>
        <label className="block"><span className="label">Severity: {severity}</span><input type="range" min={1} max={5} value={severity} onChange={e=>setSeverity(Number(e.target.value))} className="w-full"/></label>
        <label className="block"><span className="label">Blast radius: {blastRadius}%</span><input type="range" min={1} max={100} value={blastRadius} onChange={e=>setBlastRadius(Number(e.target.value))} className="w-full"/></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={approvalRequired} onChange={e=>setApprovalRequired(e.target.checked)}/> Require approval before simulation</label>
        {approvalRequired && <label className="flex items-center gap-2 text-sm text-amber-300"><input type="checkbox" checked={simulationApproved} onChange={e=>setSimulationApproved(e.target.checked)}/> I approve this controlled simulation</label>}
        <label className="block"><span className="label">Rollback plan</span><textarea className="input min-h-16 resize-y" value={rollbackPlan} onChange={e=>setRollbackPlan(e.target.value)}/></label>
        <button className="btn w-full" onClick={run} disabled={running}>{running?"Running Simulation...":"Run Chaos Experiment"}</button>
        {err && <div className="text-red-400 text-sm">{err}</div>}
        <div className="border-t border-slate-800 pt-3"><div className="label mb-2">Predefined Experiments</div>
          <div className="space-y-2">{predefined.map(p=><button key={p.id} className="w-full text-left bg-panel2 p-2 rounded hover:bg-slate-700" onClick={()=>{setType(p.failure_type); setSeverity(p.default_severity);}}>
            <div className="text-sm font-medium">{p.name}</div><div className="text-xs text-slate-400">{p.description}</div>
          </button>)}</div>
        </div>
      </div>
      <div className="space-y-4">
        <InfraGraph infra={infra} simulation={result} onChange={()=>{}} editable={false}/>
        {result && <div className="card p-4">
          <div className="font-medium mb-2">Simulation Impact</div>
          <div className="grid grid-cols-4 gap-3 text-sm">
            <div className="bg-panel2 p-2 rounded"><div className="text-slate-400">Availability</div><div className="font-semibold">{result.impact.availability_pct}%</div></div>
            <div className="bg-panel2 p-2 rounded"><div className="text-slate-400">Affected</div><div className="font-semibold">{result.impact.affected_count}/{result.impact.total_nodes}</div></div>
            <div className="bg-panel2 p-2 rounded"><div className="text-slate-400">Recovery</div><div className="font-semibold">{result.impact.estimated_recovery_sec}s</div></div>
            <div className="bg-panel2 p-2 rounded"><div className="text-slate-400">Score</div><div className="font-semibold">{result.resilience.score}</div></div>
          </div>
          <div className="mt-3 text-sm"><div className="text-slate-400 mb-1">Propagation Path</div>
            <div className="max-h-40 overflow-auto space-y-1">{result.propagation_path.map(p=><div key={p.order} className="text-slate-300">{p.order}. {p.from_node} → {p.to_node} ({p.resulting_status})</div>)}{result.propagation_path.length===0 && <div className="text-slate-500">No propagation.</div>}</div>
          </div>
        </div>}
      </div>
    </div>
  </div>;
}
