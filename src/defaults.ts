import type { ProjectState } from "./types";

export const URGENCY_PRESETS = {
  critical: { frameInterval: 1.0, frameBatchSize: 1, storiesBatchSize: 1 },
  high: { frameInterval: 2.0, frameBatchSize: 3, storiesBatchSize: 2 },
  medium: { frameInterval: 3.0, frameBatchSize: 5, storiesBatchSize: 3 },
  low: { frameInterval: 5.0, frameBatchSize: 10, storiesBatchSize: 5 },
} as const;

/* ── Model catalog (GPU-independent properties) ───────────────────── */

export interface ModelSpec {
  type: "vlm" | "llm" | "vlm+llm";
  imageTokens: number; // 0 for LLM-only
  vram: number; // GB
}

export const MODEL_CATALOG: Record<string, ModelSpec> = {
  "Qwen3-VL-8B": { type: "vlm+llm", imageTokens: 550, vram: 16 },
  "Qwen2.5-VL-7B": { type: "vlm+llm", imageTokens: 500, vram: 14 },
  "LLaVA-1.6-13B": { type: "vlm", imageTokens: 600, vram: 26 },
  "Llama-3.1-8B": { type: "llm", imageTokens: 0, vram: 16 },
  "Llama-3.1-70B": { type: "llm", imageTokens: 0, vram: 40 },
  "Mistral-7B": { type: "llm", imageTokens: 0, vram: 14 },
};

/* ── GPU catalog ──────────────────────────────────────────────────── */

export interface GpuSpec {
  label: string;
  vram: number; // GB
}

export const GPU_CATALOG: Record<string, GpuSpec> = {
  "GB10 Blackwell": { label: "NVIDIA GB10 Grace Blackwell (GX10)", vram: 128 },
  "A10G": { label: "NVIDIA A10G (24 GB)", vram: 24 },
  "A100-40": { label: "NVIDIA A100 (40 GB)", vram: 40 },
  "A100-80": { label: "NVIDIA A100 (80 GB)", vram: 80 },
  "H100": { label: "NVIDIA H100 (80 GB)", vram: 80 },
  "L40S": { label: "NVIDIA L40S (48 GB)", vram: 48 },
};

/* ── Performance matrix: model × GPU → throughput & latency ──────── */

export interface PerfEntry {
  outputTokS: number; // output tokens/second
  latency: number; // seconds per request (avg wall-clock)
}

// Key format: "model::gpu"
export const PERF_MATRIX: Record<string, PerfEntry> = {
  // Qwen3-VL-8B
  "Qwen3-VL-8B::GB10 Blackwell": { outputTokS: 150, latency: 1.5 },
  "Qwen3-VL-8B::A10G": { outputTokS: 45, latency: 2.5 },
  "Qwen3-VL-8B::A100-40": { outputTokS: 80, latency: 1.8 },
  "Qwen3-VL-8B::A100-80": { outputTokS: 90, latency: 1.6 },
  "Qwen3-VL-8B::H100": { outputTokS: 180, latency: 1.0 },
  "Qwen3-VL-8B::L40S": { outputTokS: 65, latency: 2.2 },

  // Qwen2.5-VL-7B
  "Qwen2.5-VL-7B::GB10 Blackwell": { outputTokS: 170, latency: 1.2 },
  "Qwen2.5-VL-7B::A10G": { outputTokS: 50, latency: 2.0 },
  "Qwen2.5-VL-7B::A100-40": { outputTokS: 90, latency: 1.5 },
  "Qwen2.5-VL-7B::H100": { outputTokS: 200, latency: 0.8 },
  "Qwen2.5-VL-7B::L40S": { outputTokS: 70, latency: 1.8 },

  // LLaVA-1.6-13B
  "LLaVA-1.6-13B::A100-40": { outputTokS: 55, latency: 3.0 },
  "LLaVA-1.6-13B::A100-80": { outputTokS: 60, latency: 2.8 },
  "LLaVA-1.6-13B::H100": { outputTokS: 100, latency: 1.8 },
  "LLaVA-1.6-13B::L40S": { outputTokS: 40, latency: 3.5 },

  // Llama-3.1-8B
  "Llama-3.1-8B::GB10 Blackwell": { outputTokS: 200, latency: 0.6 },
  "Llama-3.1-8B::A10G": { outputTokS: 70, latency: 1.0 },
  "Llama-3.1-8B::A100-40": { outputTokS: 110, latency: 0.8 },
  "Llama-3.1-8B::H100": { outputTokS: 250, latency: 0.4 },
  "Llama-3.1-8B::L40S": { outputTokS: 85, latency: 1.2 },

  // Llama-3.1-70B
  "Llama-3.1-70B::A100-80": { outputTokS: 30, latency: 3.0 },
  "Llama-3.1-70B::H100": { outputTokS: 60, latency: 1.5 },

  // Mistral-7B
  "Mistral-7B::GB10 Blackwell": { outputTokS: 210, latency: 0.5 },
  "Mistral-7B::A10G": { outputTokS: 75, latency: 0.9 },
  "Mistral-7B::A100-40": { outputTokS: 120, latency: 0.7 },
  "Mistral-7B::H100": { outputTokS: 260, latency: 0.3 },
  "Mistral-7B::L40S": { outputTokS: 90, latency: 1.0 },
};

/** Look up performance for a model+GPU combo. Returns undefined if no data. */
export function lookupPerf(model: string, gpu: string): PerfEntry | undefined {
  return PERF_MATRIX[`${model}::${gpu}`];
}

/** Detect which GPU key matches a hardware item's gpuName (best-effort match). */
export function detectGpuKey(gpuName: string): string | undefined {
  const lower = gpuName.toLowerCase();
  if (lower.includes("gb10") || lower.includes("blackwell")) return "GB10 Blackwell";
  if (lower.includes("h100")) return "H100";
  if (lower.includes("a100") && lower.includes("80")) return "A100-80";
  if (lower.includes("a100")) return "A100-40";
  if (lower.includes("l40")) return "L40S";
  if (lower.includes("a10")) return "A10G";
  return undefined;
}

/** Get list of models compatible as VLM (has vision). */
export function vlmModels(): string[] {
  return Object.entries(MODEL_CATALOG)
    .filter(([, s]) => s.type === "vlm" || s.type === "vlm+llm")
    .map(([k]) => k);
}

/** Get list of models compatible as LLM. */
export function llmModels(): string[] {
  return Object.entries(MODEL_CATALOG)
    .filter(([, s]) => s.type === "llm" || s.type === "vlm+llm")
    .map(([k]) => k);
}

/* ── Legacy compat: old MODEL_PRESETS format for any code still using it ─ */
export const MODEL_PRESETS: Record<
  string,
  { vlmImageTokens: number; vlmOutputTokS: number; llmOutputTokS: number; vlmLatency: number; llmLatency: number; vlmVram: number }
> = {};
// Populated dynamically won't be used — Tab1 now uses MODEL_CATALOG + PERF_MATRIX.

/* ── Default state ────────────────────────────────────────────────── */

export const DEFAULT_STATE: ProjectState = {
  general: {
    projectName: "",
    client: "",
    location: "",
    retentionYears: 3,
    operatingHours: 24,
  },
  events: [
    {
      id: "evt-1",
      name: "Persona con capucha",
      observationPrompt:
        "Describe what you see: number of people, what they are wearing (especially hoods, hats, masks), their behavior.",
      decisionPrompt:
        "You are a security system. Detect if any person has a hood up covering their head. If detected, set event_detected=true, severity=high.",
      cameras: 4,
      estimatedFrequency: 2,
      urgency: "high",
    },
  ],
  cameras: {
    total: 4,
    resolution: "1280x720",
    jpegQuality: 85,
    bitrateRtsp: 2.5,
    protocol: "rtsp",
    integrations: 1,
    eventsPerPrompt: 12,
  },
  pipeline: {
    frameInterval: 2.0,
    frameBatchSize: 3,
    frameBufferMaxSize: 10,
    storiesBatchSize: 2,
    storiesBufferMaxSize: 20,
  },
  models: {
    vlmModel: "Qwen3-VL-8B",
    llmModel: "Qwen3-VL-8B",
    vlmImageTokens: 550,
    vlmOutputTokS: 150,
    llmOutputTokS: 150,
    vlmLatency: 1.5,
    llmLatency: 1.5,
    vlmVram: 16,
    llmVram: 16,
    manualOverride: false,
  },
  evidence: {
    preSeconds: 3,
    postSeconds: 3,
    recordingRetentionMin: 30,
    frameRetentionSec: 30,
    concurrentViewers: 2,
  },
  hardware: [
    {
      id: "hw-1",
      name: "ASUS Ascent GX10",
      cpuCores: 10,
      gpuName: "NVIDIA GB10 Grace Blackwell",
      gpuVram: 128,
      gpuOutputTokS: 150,
      ramGb: 128,
      unifiedMemory: true,
      storageGb: 2000,
      tdpWatts: 100,
      priceUsd: 3299,
      quantity: 1,
    },
  ],
  extras: [],
  opex: {
    electricityCostKwh: 0.1,
    pue: 1.2,
    operatingHoursPerDay: 24,
    internetCostMonth: 0,
    supportCostMonth: 0,
    engineeringHours: 40,
    engineeringRate: 150,
    licenseCostMonth: 0,
    thirdPartyLicensesMonth: 0,
  },
  cloudPricing: [
    { name: "GPT-4o", inputPerMTok: 2.5, outputPerMTok: 10.0 },
    { name: "GPT-4o-mini", inputPerMTok: 0.15, outputPerMTok: 0.6 },
    { name: "Claude Sonnet 4", inputPerMTok: 3.0, outputPerMTok: 15.0 },
    { name: "Claude Haiku 4", inputPerMTok: 0.8, outputPerMTok: 4.0 },
  ],
};
