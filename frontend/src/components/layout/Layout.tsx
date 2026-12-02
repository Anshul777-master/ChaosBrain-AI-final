import { NavLink } from "react-router-dom";
import { Activity, Network, Flame, Shield, Wrench, History, Settings, Globe, BookOpen } from "lucide-react";

const items = [
  {to:"/", label:"Dashboard", icon:Activity},
  {to:"/testing-lab", label:"Testing Lab", icon:Globe},
  {to:"/infrastructure", label:"Infrastructure", icon:Network},
  {to:"/chaos", label:"Chaos Sim", icon:Flame},
  {to:"/resilience", label:"Resilience", icon:Shield},
  {to:"/remediation", label:"AI Remediation", icon:Wrench},
  {to:"/history", label:"Reports & History", icon:History},
  {to:"/about", label:"About Project", icon:BookOpen},
  {to:"/settings", label:"Settings", icon:Settings},
];

export default function Layout({children}:{children:React.ReactNode}) {
  return <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[248px_1fr]">
    <aside className="bg-[#090d18]/95 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-white/[0.06] p-3 lg:p-4 lg:sticky lg:top-0 lg:h-screen">
      <div className="mb-3 lg:mb-7 px-2 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#6f9cff] to-[#4d62d8] flex items-center justify-center shadow-[0_8px_24px_rgba(91,140,255,.22)]">
          <Activity size={20} className="text-white"/>
        </div>
        <div>
          <div className="text-lg font-bold text-white tracking-tight">ChaosBrain <span className="text-[#80a6ff]">AI</span></div>
          <div className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Reliability platform</div>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto lg:block lg:space-y-1 pb-1">
        {items.map(i=>{const Icon=i.icon; return <NavLink key={i.to} to={i.to} end={i.to==="/"} className={({isActive})=>`group flex shrink-0 items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${isActive?"bg-gradient-to-r from-[#5b8cff]/20 to-[#5b8cff]/5 text-[#91b1ff] border border-[#5b8cff]/20 shadow-[inset_3px_0_0_#6f9cff]":"text-slate-400 border border-transparent hover:text-slate-200 hover:bg-white/[0.04]"}`}><Icon size={16} className="shrink-0"/><span>{i.label}</span></NavLink>})}
      </nav>
      <div className="hidden lg:block absolute bottom-4 left-4 right-4 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
        <div className="flex items-center gap-2 text-xs text-slate-300"><span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.7)]"/>System operational</div>
        <div className="mt-1.5 text-[10px] leading-relaxed text-slate-500">Safe, controlled resilience testing environment</div>
      </div>
    </aside>
    <main className="p-4 lg:p-6 overflow-auto min-w-0">{children}</main>
  </div>;
}
