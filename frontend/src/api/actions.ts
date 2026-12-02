import { api, API_TIMEOUT_MS } from "./client";
import type { ChaosExperiment, SimulationResult, Remediation, WebsiteTestResult } from "../types";

export const chaosApi = {
  predefined: async () => (await api.get("/api/chaos/experiments/predefined")).data,
  simulate: async (infrastructure_id:number, experiment: ChaosExperiment) => (await api.post<SimulationResult>("/api/chaos/simulate", {infrastructure_id, experiment})).data,
};
export const remediationApi = {
  generate: async (run_id:number, language:string) => (await api.post<Remediation>("/api/remediation/generate", {run_id, language})).data,
  byRun: async (run_id:number) => (await api.get<Remediation[]>(`/api/remediation/run/${run_id}`)).data,
  validate: async (id:number) => (await api.post<Remediation>(`/api/remediation/${id}/validate`)).data,
  approve: async (id:number, payload:{reviewer:string;notes:string}) => (await api.post<Remediation>(`/api/remediation/${id}/approve`, payload)).data,
};
export const historyApi = {
  runs: async () => (await api.get("/api/history/runs")).data,
  run: async (id:number) => (await api.get(`/api/history/runs/${id}`)).data,
};
export const monitoringApi = {
  status: async () => (await api.get("/api/monitoring/status")).data,
  settings: async () => (await api.get("/api/monitoring/settings")).data,
  updateSettings: async (p:any) => (await api.put("/api/monitoring/settings", p)).data,
  reliability: async (sloTarget=99.9) => (await api.get(`/api/monitoring/reliability?slo_target=${sloTarget}`)).data,
};
export const websiteTestApi = {
  run: async (payload:{url:string; mode:string; include_api_endpoint?:string}) => (await api.post<WebsiteTestResult>("/api/website-tests/run", payload, { timeout: API_TIMEOUT_MS })).data,
  list: async () => (await api.get("/api/website-tests", { timeout: API_TIMEOUT_MS })).data,
  get: async (id:number) => (await api.get<WebsiteTestResult>(`/api/website-tests/${id}`, { timeout: API_TIMEOUT_MS })).data,
};
export const chatbotApi = {
  ask: async (
    message:string,
    context?:WebsiteTestResult,
    history?:{role:"user"|"assistant";content:string}[],
  ) => (await api.post("/api/chatbot/ask", {message, context, history}, { timeout: API_TIMEOUT_MS })).data,
};
export const scheduleApi = {
  list: async () => (await api.get("/api/schedules")).data,
  create: async (payload:{name:string;url:string;test_mode:string;interval_minutes:number;enabled:boolean}) => (await api.post("/api/schedules", payload)).data,
  remove: async (id:number) => (await api.delete(`/api/schedules/${id}`)).data,
  run: async (id:number) => (await api.post(`/api/schedules/${id}/run`, {}, {timeout:API_TIMEOUT_MS})).data,
};
