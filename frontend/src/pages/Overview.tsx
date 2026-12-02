import { useEffect, useState } from "react";
import { historyApi, monitoringApi, websiteTestApi } from "../api/actions";
import type { Infrastructure, SimulationResult, WebsiteTestResult } from "../types";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from "recharts";
import { Activity, Globe2, Network, ShieldCheck, Target, ArrowUpRight } from "lucide-react";

export default function Overview({infra, sim, websiteTest}:{infra:Infrastructure|null; sim:SimulationResult|null; websiteTest:WebsiteTestResult|null}) {
  const [runs,setRuns]=useState<any[]>([]);
  const [webTests,setWebTests]=useState<any[]>([]);
  const [mon,setMon]=useState<any>(null);
  const [reliability,setReliability]=useState<any>(null);
  useEffect(()=>{ historyApi.runs().then(setRuns).catch(()=>{}); websiteTestApi.list().then(setWebTests).catch(()=>{}); monitoringApi.status().then(setMon).catch(()=>{}); monitoringApi.reliability().then(setReliability).catch(()=>{}); },[sim?.run_id, websiteTest?.id]);
  const latestWeb = websiteTest || null;
  const score = latestWeb?.overall_score ?? sim?.resilience?.score ?? 100;
  const cls = latestWeb?.classification ?? sim?.resilience?.classification ?? "Excellent";
  const chart = webTests.slice().reverse().map(r=>({name:`#${r.id}`, score:r.overall_score}));
  const failData = latestWeb ? Object.entries(latestWeb.factors).map(([k,v]:any)=>({name:k.replaceAll("_"," "), value:v.score})) : [];
  const metricCards = [
    {label:"Resilience Score", value:score, detail:cls, icon:ShieldCheck, accent:"text-emerald-400", glow:"bg-emerald-400/10"},
    {label:"Website Tests", value:webTests.length, detail:"total runs", icon:Globe2, accent:"text-blue-400", glow:"bg-blue-400/10"},
    {label:"Infra Nodes", value:infra?.nodes.length ?? 0, detail:"graph components", icon:Network, accent:"text-violet-400", glow:"bg-violet-400/10"},
    {label:"Monitoring", value:mon?.system_health ?? "—", detail:"simulated status", icon:Activity, accent:"text-cyan-400", glow:"bg-cyan-400/10"},
    {label:"Simulation SLO", value:reliability?.observed_availability_pct == null ? "—" : `${reliability.observed_availability_pct}%`, detail:`${reliability?.sample_count ?? 0} samples · target ${reliability?.slo_target_pct ?? 99.9}%`, icon:Target, accent:"text-amber-400", glow:"bg-amber-400/10"},
  ];
  return <div className="space-y-6 max-w-[1500px] mx-auto">
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#11182a] via-[#0d1424] to-[#09101d] px-5 py-5 sm:px-7 sm:py-6">
      <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-blue-500/[0.07] blur-3xl"/>
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7e9fea]"><span className="h-px w-5 bg-[#7e9fea]"/>Command center</div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">ChaosBrain AI Dashboard</h1>
          <p className="mt-1.5 text-sm text-slate-400">Resilience simulation, website testing, and remediation insights.</p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-3 py-1.5 text-xs text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.8)]"/>Controlled environment
        </div>
      </div>
    </div>
    <div className="grid sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
      {metricCards.map(m=>{const Icon=m.icon; return <div key={m.label} className="card group p-4 transition-all duration-200 hover:-translate-y-0.5">
        <div className="flex items-start justify-between">
          <div className="text-slate-400 text-xs font-medium uppercase tracking-[0.08em]">{m.label}</div>
          <div className={`h-9 w-9 rounded-lg ${m.glow} grid place-items-center`}><Icon size={17} className={m.accent}/></div>
        </div>
        <div className="mt-3 text-3xl font-semibold tracking-tight text-white">{m.value}</div>
        <div className={`mt-1 truncate text-xs ${m.accent === "text-emerald-400" ? m.accent : "text-slate-500"}`}>{m.detail}</div>
      </div>})}
    </div>
    <div className="grid lg:grid-cols-2 gap-4">
      <div className="card p-5 h-80"><div className="mb-4 flex items-center justify-between"><div><div className="font-medium text-slate-100">Website Resilience History</div><div className="mt-1 text-xs text-slate-500">Score across recent test runs</div></div><div className="h-8 w-8 rounded-lg bg-blue-400/10 grid place-items-center"><Globe2 size={15} className="text-blue-400"/></div></div>
        <ResponsiveContainer width="100%" height="82%"><LineChart data={chart}><defs><linearGradient id="scoreGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6f9cff" stopOpacity={0.28}/><stop offset="100%" stopColor="#6f9cff" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#263247" vertical={false}/><XAxis dataKey="name" stroke="#64748b" tick={{fontSize:11}}/><YAxis stroke="#64748b" tick={{fontSize:11}} domain={[0,100]}/><Tooltip contentStyle={{background:"#11182a",border:"1px solid rgba(148,163,184,.15)",borderRadius:"10px",fontSize:"12px"}}/><Line type="monotone" dataKey="score" stroke="#75a0ff" strokeWidth={2.5} dot={{r:3,fill:"#75a0ff",strokeWidth:0}} activeDot={{r:5,fill:"#75a0ff",stroke:"#dbeafe",strokeWidth:2}}/></LineChart></ResponsiveContainer>
      </div>
      <div className="card p-5 h-80"><div className="mb-4 flex items-center justify-between"><div><div className="font-medium text-slate-100">Latest Factor Scores</div><div className="mt-1 text-xs text-slate-500">Dimension-level resilience breakdown</div></div><div className="h-8 w-8 rounded-lg bg-violet-400/10 grid place-items-center"><Target size={15} className="text-violet-400"/></div></div>
        <ResponsiveContainer width="100%" height="82%"><BarChart data={failData}><CartesianGrid strokeDasharray="3 3" stroke="#263247" vertical={false}/><XAxis dataKey="name" stroke="#64748b" tick={{fontSize:10}} interval={0} angle={-12} height={55}/><YAxis stroke="#64748b" tick={{fontSize:11}} domain={[0,100]}/><Tooltip cursor={{fill:"rgba(148,163,184,.04)"}} contentStyle={{background:"#11182a",border:"1px solid rgba(148,163,184,.15)",borderRadius:"10px",fontSize:"12px"}}/><Bar dataKey="value" fill="#7c91e8" radius={[5,5,0,0]} /></BarChart></ResponsiveContainer>
      </div>
    </div>
    <div className="grid lg:grid-cols-2 gap-4">
      <div className="card p-5"><div className="mb-4 flex items-center justify-between"><div className="font-medium">Recent Website Tests</div><Globe2 size={16} className="text-blue-400"/></div>
        <div className="space-y-1.5 text-sm">{webTests.slice(0,5).map(r=><div key={r.id} className="group flex items-center justify-between rounded-lg border border-transparent px-3 py-2.5 transition hover:border-white/[0.06] hover:bg-white/[0.025]"><span className="truncate pr-3 text-slate-300"><span className="mr-2 text-[10px] text-slate-600">#{r.id}</span>{r.url}</span><span className="flex shrink-0 items-center gap-1.5 text-xs text-slate-400"><span className="font-semibold text-slate-200">{r.overall_score}</span>{r.classification}<ArrowUpRight size={12} className="opacity-0 transition group-hover:opacity-100"/></span></div>)}{webTests.length===0 && <div className="rounded-lg border border-dashed border-slate-700/60 px-4 py-8 text-center text-sm text-slate-500">No website tests yet. Use Testing Lab to begin.</div>}</div>
      </div>
      <div className="card p-5"><div className="mb-4 flex items-center justify-between"><div className="font-medium">Recent Chaos Simulations</div><Activity size={16} className="text-amber-400"/></div>
        <div className="space-y-1.5 text-sm">{runs.slice(0,5).map(r=><div key={r.id} className="group flex items-center justify-between rounded-lg border border-transparent px-3 py-2.5 transition hover:border-white/[0.06] hover:bg-white/[0.025]"><span className="text-slate-300"><span className="mr-2 text-[10px] text-slate-600">#{r.id}</span>{r.experiment_type} <span className="text-slate-500">on</span> {r.target_node_key}</span><span className="flex items-center gap-1.5 text-xs text-slate-400"><span className="font-semibold text-slate-200">{r.resilience_score}</span><ArrowUpRight size={12} className="opacity-0 transition group-hover:opacity-100"/></span></div>)}{runs.length===0 && <div className="rounded-lg border border-dashed border-slate-700/60 px-4 py-8 text-center text-sm text-slate-500">No simulations yet. Run a chaos experiment.</div>}</div>
      </div>
    </div>
  </div>;
}
