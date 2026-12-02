import { useEffect, useState } from "react";
import axios from "axios";
import { scheduleApi, websiteTestApi } from "../api/actions";
import { API_TIMEOUT_MS } from "../api/client";
import type { WebsiteTestResult } from "../types";
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

function ScoreRing({score}:{score:number}) {
  const color = score>=90?"#22c55e":score>=75?"#5b8cff":score>=50?"#f59e0b":score>=25?"#fb7185":"#ef4444";
  return <div className="relative w-44 h-44 rounded-full grid place-items-center" style={{background:`conic-gradient(${color} ${score*3.6}deg, #1e293b 0deg)`}}>
    <div className="w-36 h-36 rounded-full bg-panel grid place-items-center text-center"><div><div className="text-4xl font-bold">{score}</div><div className="text-xs text-slate-400">/ 100</div></div></div>
  </div>;
}

function getErrorMessage(e: unknown): string {
  if (axios.isAxiosError(e)) {
    if (e.code === "ECONNABORTED" || /timeout/i.test(e.message || "")) return "Website request timed out.";
    if (!e.response) return "Backend server is unavailable. Please start the backend.";
    const detail = (e.response.data as any)?.detail;
    if (typeof detail === "string" && detail) return detail;
    return `Request failed (${e.response.status}).`;
  }
  if (e instanceof Error) return e.message;
  return "Unexpected error while running resilience test.";
}

export default function TestingLab({onResult, latest}:{onResult:(r:WebsiteTestResult)=>void; latest:WebsiteTestResult|null}) {
  const [url,setUrl]=useState("https://example.com");
  const [apiEndpoint,setApiEndpoint]=useState("");
  const [mode,setMode]=useState("safe_external");
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");
  const [res,setRes]=useState<WebsiteTestResult|null>(latest);
  const [scheduleName,setScheduleName]=useState("Hourly resilience check");
  const [interval,setInterval]=useState(60);
  const [schedules,setSchedules]=useState<any[]>([]);
  useEffect(()=>{ scheduleApi.list().then(setSchedules).catch(()=>{}); },[]);

  const createSchedule = async () => {
    if (!url.trim()) { setErr("Please enter a website URL before scheduling."); return; }
    try {
      await scheduleApi.create({name:scheduleName.trim()||"Resilience check",url:url.trim(),test_mode:mode,interval_minutes:interval,enabled:true});
      setSchedules(await scheduleApi.list());
      setErr("");
    } catch(e:unknown) { setErr(getErrorMessage(e)); }
  };

  const run = async () => {
    const target = url.trim();
    if (!target) { setErr("Please enter a website URL."); return; }
    setLoading(true); setErr("");
    try {
      const r = await websiteTestApi.run({url: target, mode, include_api_endpoint: apiEndpoint.trim() || undefined});
      if (!r || typeof r.overall_score !== "number" || !Array.isArray(r.tests)) throw new Error("Invalid response from backend.");
      setRes(r); onResult(r);
    } catch(e: unknown) {
      setErr(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const factorData = res ? Object.entries(res.factors || {}).map(([k,v]:any)=>({factor:k.replaceAll("_"," "), score:Number(v.score)||0})) : [];
  const passedCount = res?.tests?.filter((t:any)=>t.passed).length ?? 0;
  const failedCount = res?.tests?.filter((t:any)=>!t.passed).length ?? 0;

  return <div className="space-y-6">
    <div>
      <h1 className="text-3xl font-semibold">Website Resilience Testing Lab</h1>
      <p className="text-slate-400 mt-1">Run safe, low-volume resilience checks and clearly labeled simulations. No destructive attacks.</p>
    </div>

    <div className="card p-5 grid lg:grid-cols-[1fr_320px] gap-4">
      <div className="space-y-3">
        <label className="block"><span className="label">Website URL (test only sites you own or have permission to test)</span><input className="input" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://example.com"/></label>
        <div className="grid md:grid-cols-2 gap-3">
          <label className="block"><span className="label">Optional API Endpoint</span><input className="input" value={apiEndpoint} onChange={e=>setApiEndpoint(e.target.value)} placeholder="https://example.com/api/health"/></label>
          <label className="block"><span className="label">Mode</span><select className="input" value={mode} onChange={e=>setMode(e.target.value)}><option value="safe_external">Safe External Checks</option><option value="simulated">Simulated/Local Assessment</option></select></label>
        </div>
        <div className="flex gap-3 items-center"><button className="btn" onClick={run} disabled={loading}>{loading?"Running Resilience Test...":"Start Resilience Test"}</button><span className="text-xs text-slate-500">Request timeout: {Math.round(API_TIMEOUT_MS/1000)}s. Rate-limited, non-invasive.</span></div>
        {err && <div className="text-red-300 text-sm bg-red-500/10 border border-red-500/30 p-3 rounded">{err}</div>}
      </div>
      <div className="bg-panel2 rounded-xl p-4 text-sm text-slate-300 space-y-2 border border-slate-800">
        <div className="font-medium text-white">What gets tested</div>
        <ul className="list-disc ml-5 space-y-1 text-slate-400">
          <li>Server availability & HTTP status</li><li>API probes & response behavior</li><li>Latency/network stress (simulated/labeled)</li>
          <li>Backend error inference</li><li>Performance timing</li><li>HTTPS/cert/basic security headers</li>
        </ul>
      </div>
    </div>

    <div className="card p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <div className="flex-1 grid md:grid-cols-3 gap-3">
          <label className="block"><span className="label">Schedule Name</span><input className="input" value={scheduleName} onChange={e=>setScheduleName(e.target.value)}/></label>
          <label className="block"><span className="label">Frequency</span><select className="input" value={interval} onChange={e=>setInterval(Number(e.target.value))}><option value={15}>Every 15 minutes</option><option value={60}>Every hour</option><option value={360}>Every 6 hours</option><option value={1440}>Every day</option></select></label>
          <label className="block"><span className="label">Target</span><input className="input" value={url} readOnly/></label>
        </div>
        <button className="btn whitespace-nowrap" onClick={createSchedule}>Schedule Test</button>
      </div>
      {schedules.length>0 && <div className="mt-4 border-t border-slate-800 pt-3 space-y-2">
        {schedules.map(s=><div key={s.id} className="flex items-center justify-between rounded-lg bg-panel2 px-3 py-2 text-sm"><div><span className="font-medium">{s.name}</span><span className="ml-2 text-slate-400">{s.url} · every {s.interval_minutes}m</span></div><div className="flex gap-2"><button className="btn-secondary" onClick={async()=>{await scheduleApi.run(s.id);setSchedules(await scheduleApi.list());}}>Run now</button><button className="btn-secondary" onClick={async()=>{await scheduleApi.remove(s.id);setSchedules(await scheduleApi.list());}}>Remove</button></div></div>)}
      </div>}
    </div>

    {res && <>
      <div className="grid lg:grid-cols-[260px_1fr_1fr] gap-4">
        <div className="card p-5 flex flex-col items-center justify-center"><ScoreRing score={res.overall_score}/><div className="mt-3 font-medium text-accent">{res.classification}</div><div className="text-xs text-slate-500 mt-1 text-center">{res.url}</div><div className="text-xs text-slate-400 mt-2">Passed: {passedCount} · Failed: {failedCount}</div></div>
        <div className="card p-4 h-72"><div className="font-medium mb-2">Factor Scores</div><ResponsiveContainer width="100%" height="90%"><BarChart data={factorData}><CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="factor" stroke="#94a3b8" tick={{fontSize:10}} interval={0} angle={-15} height={50}/><YAxis domain={[0,100]} stroke="#94a3b8"/><Tooltip/><Bar dataKey="score" fill="#5b8cff"/></BarChart></ResponsiveContainer></div>
        <div className="card p-4 h-72"><div className="font-medium mb-2">Resilience Radar</div><ResponsiveContainer width="100%" height="90%"><RadarChart data={factorData}><PolarGrid stroke="#334155"/><PolarAngleAxis dataKey="factor" tick={{fill:"#94a3b8",fontSize:10}}/><Radar dataKey="score" stroke="#5b8cff" fill="#5b8cff" fillOpacity={0.35}/></RadarChart></ResponsiveContainer></div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card p-4"><div className="font-medium mb-3">Factor Breakdown (Weighted)</div>
          <div className="space-y-2 text-sm">{Object.entries(res.factors || {}).map(([k,v]:any)=><div key={k} className="bg-panel2 rounded p-2 border border-slate-800"><div className="flex justify-between"><span className="capitalize">{k.replaceAll("_"," ")}</span><span>{v.score}/100 · wt {Math.round(v.weight*100)}% · +{v.weighted_score}</span></div><div className="text-xs text-slate-400">{v.summary} Passed {v.passed}, Failed {v.failed}</div></div>)}</div>
        </div>
        <div className="card p-4"><div className="font-medium mb-3">Issues & Recommendations</div>
          <div className="text-sm"><div className="text-red-300 font-medium">Critical Issues</div><ul className="list-disc ml-5 text-slate-300 mb-3">{(res.critical_issues||[]).map((i,idx)=><li key={idx}>{i}</li>)}{!(res.critical_issues||[]).length&&<li className="text-slate-500">None detected.</li>}</ul>
          <div className="text-amber-300 font-medium">Warnings</div><ul className="list-disc ml-5 text-slate-300 mb-3">{(res.warnings||[]).map((i,idx)=><li key={idx}>{i}</li>)}{!(res.warnings||[]).length&&<li className="text-slate-500">None.</li>}</ul>
          <div className="text-green-300 font-medium">Recommendations</div><ul className="list-disc ml-5 text-slate-300">{(res.recommendations||[]).map((i,idx)=><li key={idx}>{i}</li>)}</ul></div>
        </div>
      </div>

      <div className="card p-4"><div className="font-medium mb-2">Detailed Test Results</div>
        <div className="overflow-auto"><table className="w-full text-sm"><thead className="text-slate-400"><tr><th className="text-left p-2">Test</th><th>Category</th><th>Status</th><th className="text-left">Detail</th></tr></thead>
        <tbody>{(res.tests||[]).map((t:any,i:number)=><tr key={i} className="border-t border-slate-800"><td className="p-2">{t.name}{t.simulated?<span className="ml-2 text-[10px] text-amber-300">simulated</span>:null}</td><td className="text-center">{t.category}</td><td className={`text-center ${t.passed?"text-green-400":"text-red-400"}`}>{t.passed?"PASS":"FAIL"}</td><td className="p-2 text-slate-400">{t.detail}{t.error?` | ${t.error}`:""}</td></tr>)}</tbody></table></div>
        <div className="mt-3 text-xs text-slate-500">{res.safety_note}</div>
      </div>
    </>}
  </div>;
}
