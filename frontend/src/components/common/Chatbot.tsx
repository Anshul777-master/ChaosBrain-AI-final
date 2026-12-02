import { useEffect, useState } from "react";
import { chatbotApi } from "../../api/actions";
import { MessageSquare, X, Send } from "lucide-react";
import type { ChatMessage, WebsiteTestResult } from "../../types";

export default function Chatbot({context}:{context:WebsiteTestResult|null}) {
  const [open,setOpen]=useState(false);
  const [input,setInput]=useState("");
  const [loading,setLoading]=useState(false);
  const [msgs,setMsgs]=useState<ChatMessage[]>([{role:"assistant",content:"Hi, I'm ChaosBrain AI Assistant. Ask me about the project, resilience scores, failures, or recommendations."}]);
  const followUps = ["Why was this score assigned?", "How can I improve resilience?", "Which failures should I investigate?"];

  useEffect(()=>{
    if(context) setMsgs(m=>[...m.slice(0,1), {role:"assistant",content:`I have context for ${context.url} (score ${context.overall_score}/100). Ask why it got this score or how to improve it.`}]);
  },[context?.id]);

  const send = async () => {
    const text=input.trim();
    if(!text || loading) return;
    const history=msgs.slice(-12).map(({role,content})=>({role,content}));
    setMsgs(m=>[...m,{role:"user",content:text}]);
    setInput("");
    setLoading(true);
    try {
      const r=await chatbotApi.ask(text, context||undefined, history);
      setMsgs(m=>[...m,{role:"assistant",content:r.answer,source:r.source}]);
    } catch {
      setMsgs(m=>[...m,{role:"assistant",content:"Unable to reach chatbot API. Check that the backend is running and configured."}]);
    } finally {
      setLoading(false);
    }
  };

  return <>
    <button onClick={()=>setOpen(!open)} className="fixed bottom-5 right-5 z-50 btn rounded-full shadow-[0_12px_32px_rgba(91,140,255,.28)] flex items-center gap-2"><MessageSquare size={16}/>{open?"Close":"AI Assistant"}</button>
    {open && <div className="fixed bottom-20 right-5 z-50 w-[380px] max-w-[calc(100vw-2rem)] card shadow-[0_24px_80px_rgba(0,0,0,.45)] border-slate-700 overflow-hidden">
      <div className="p-3 border-b border-white/[0.06] flex justify-between items-center bg-gradient-to-r from-[#18223d] to-[#11182b]"><div><div className="font-medium">ChaosBrain AI Assistant</div><div className="text-[11px] text-slate-400">Gemini-powered resilience guidance</div></div><button onClick={()=>setOpen(false)} className="h-8 w-8 grid place-items-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"><X size={16}/></button></div>
      <div className="h-80 overflow-auto p-3 space-y-2">
        {msgs.map((m,i)=><div key={i} className={`text-sm p-2 rounded-lg ${m.role==="user"?"bg-accent/20 ml-8":"bg-slate-800/80 mr-4"}`}><div className="whitespace-pre-wrap break-words">{m.content}</div>{m.source && <div className="text-[10px] text-slate-500 mt-1">{m.source}</div>}</div>)}
        {loading && <div className="text-sm text-slate-400 animate-pulse">Gemini is thinking...</div>}
      </div>
      <div className="px-2 pb-2 flex gap-1.5 overflow-x-auto">{followUps.map(q=><button key={q} className="shrink-0 rounded-full border border-slate-700 px-2 py-1 text-[10px] text-slate-400 hover:text-white hover:border-slate-600" onClick={()=>setInput(q)}>{q}</button>)}</div>
      <div className="p-2 border-t border-slate-800 flex gap-2 items-end">
        <textarea
          className="input resize-none min-h-10 max-h-28"
          rows={1}
          value={input}
          onChange={e=>setInput(e.target.value)}
          onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send();}}}
          placeholder="Ask about scores, failures, SRE..."
          aria-label="Message ChaosBrain AI"
        />
        <button className="btn disabled:opacity-50" onClick={()=>void send()} disabled={loading||!input.trim()} aria-label="Send message"><Send size={14}/></button>
      </div>
      <div className="px-3 pb-2 text-[10px] text-slate-500">Enter to send · Shift+Enter for a new line</div>
    </div>}
  </>;
}
