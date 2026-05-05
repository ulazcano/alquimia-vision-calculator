import type {
  ProjectState,
  InfraRequirements,
  CostBreakdown,
} from "./types";

const FRAME_SIZE_KB: Record<string, Record<number, number>> = {
  "640x480": { 50: 35, 60: 42, 70: 55, 80: 68, 85: 80, 90: 100, 95: 140 },
  "1280x720": { 50: 100, 60: 120, 70: 155, 80: 190, 85: 225, 90: 280, 95: 400 },
  "1920x1080": { 50: 200, 60: 240, 70: 310, 80: 380, 85: 450, 90: 560, 95: 800 },
};

export function getFrameSizeKb(resolution: string, quality: number): number {
  const res = FRAME_SIZE_KB[resolution];
  if (!res) return 225;
  const keys = Object.keys(res).map(Number).sort((a, b) => a - b);
  let closest = keys[0];
  for (const k of keys) {
    if (Math.abs(k - quality) < Math.abs(closest - quality)) closest = k;
  }
  return res[closest];
}

export function calculateInfra(state: ProjectState): InfraRequirements {
  const { cameras: cam, pipeline: pipe, models, evidence: ev, general, events } = state;

  const N = cam.total;
  const f = pipe.frameInterval;
  const Bf = pipe.frameBatchSize;
  const Bs = pipe.storiesBatchSize;
  const S = getFrameSizeKb(cam.resolution, cam.jpegQuality); // KB

  // --- Prompt groups (event grouping) ---
  // Events are grouped into prompt batches of eventsPerPrompt (default 12).
  // Each group = 1 additional VLM+LLM pass per frame, multiplying token/GPU cost.
  const totalEvents = events.reduce((sum, e) => sum + 1, 0);
  const eventsPerPrompt = cam.eventsPerPrompt || 12;
  const promptGroups = Math.max(1, Math.ceil(totalEvents / eventsPerPrompt));

  // Event rate: each camera sees all events at their respective frequencies
  const eventFreqSum = events.reduce((sum, e) => sum + e.estimatedFrequency, 0);
  const totalEventRate = N * eventFreqSum; // total events/hour across all cameras
  const eventRatePerCamera = eventFreqSum;

  // --- Token calculations ---
  // Each prompt group adds ~30 tokens to the system prompt per event in that group.
  // But image tokens (95% of cost) are fixed per call regardless of events.
  const vlmInputTokensPerCall = models.vlmImageTokens + 25 + Math.min(eventsPerPrompt, totalEvents) * 3;
  const vlmOutputTokensPerCall = 115;
  // Multiply calls by promptGroups: each frame is analyzed once per group
  const callsVlmPerHour = N > 0 ? (3600 / f) * N * promptGroups : 0;
  const tokensVlmPerHour = callsVlmPerHour * (vlmInputTokensPerCall + vlmOutputTokensPerCall);

  const llmInputTokensPerCall = Bs * 110 + 175;
  const llmOutputTokensPerCall = 60;
  const callsLlmPerHour = N > 0 ? (3600 / (f * Bs)) * N * promptGroups : 0;
  const tokensLlmPerHour = callsLlmPerHour * (llmInputTokensPerCall + llmOutputTokensPerCall);

  // GPU load scales with prompt groups (each group is an independent inference pass)
  const rpsVlm = (N * promptGroups) / f;
  const rpsLlm = (N * promptGroups) / (f * Bs);

  // --- GPU capacity ---
  // Total output tokens per second needed: VLM + LLM sharing the same GPU
  // Multiplied by promptGroups since each group is a separate pass per camera
  const tokPerSecPerCameraVlm = (vlmOutputTokensPerCall * promptGroups) / f;
  const tokPerSecPerCameraLlm = (llmOutputTokensPerCall * promptGroups) / (f * Bs);
  const tokPerSecPerCamera = tokPerSecPerCameraVlm + tokPerSecPerCameraLlm;

  // Aggregate GPU throughput: sum across all hardware appliances × their quantity.
  // Each appliance contributes its gpuOutputTokS × quantity to the total GPU pool.
  // Falls back to model-level throughput if no hardware declares GPU tok/s.
  const hwGpuTokS = state.hardware.reduce((s, h) => s + h.gpuOutputTokS * h.quantity, 0);
  // Fallback when no hardware declares GPU throughput: use the minimum of VLM/LLM
  // model throughputs. This is conservative (underestimates capacity) which is safe
  // for sizing. The GPU timeshares between VLM and LLM workloads; using min() means
  // we assume the GPU can only sustain the slower model's rate. For unified models
  // (ADR-008, same model for VLM+LLM), both values are equal so min = either.
  const singleGpuTokS = Math.min(models.vlmOutputTokS, models.llmOutputTokS) || models.vlmOutputTokS || models.llmOutputTokS;
  const totalGpuTokS = hwGpuTokS > 0 ? hwGpuTokS : singleGpuTokS;

  const maxCamerasGpuRaw = totalGpuTokS > 0 ? totalGpuTokS / tokPerSecPerCamera : 999;
  const maxCamerasGpu = Math.round(maxCamerasGpuRaw * 10) / 10;
  const gpuUtil = maxCamerasGpuRaw > 0 ? Math.round((N / maxCamerasGpuRaw) * 100) : (N > 0 ? 999 : 0);

  // --- Latency ---
  // Each VLM batch processes Bf frames and produces Bf stories.
  // We need ceil(Bs/Bf) VLM batches to accumulate enough stories for the LLM.
  // Each VLM batch takes: Bf*f (accumulation) + Bf*vlmLatency (sequential inference).
  // With multiple prompt groups, each group adds a full VLM processing cycle per batch.
  //
  // Contention multiplier: at high GPU utilization, queueing increases inference latency.
  // Linear ramp from 1.0x at ≤70% to ~2.5x at 100%. Only affects inference times,
  // not frame/story accumulation times.
  const rawUtil = maxCamerasGpuRaw > 0 ? N / maxCamerasGpuRaw : 0;
  const contentionFactor = 1 + Math.max(0, (rawUtil - 0.7)) * 5;

  const vlmBatchesForStories = Math.max(1, Math.ceil(Bs / Bf));
  const vlmBatchTime = (Bf * f) + promptGroups * (Bf * models.vlmLatency * contentionFactor);
  const latency = vlmBatchesForStories * vlmBatchTime + models.llmLatency * contentionFactor;

  // --- Engine RAM ---
  const frameBufferMb = N * (pipe.frameBufferMaxSize * S) / 1024;
  const storiesBufferMb = N * (pipe.storiesBufferMaxSize * (S + 0.5)) / 1024;
  const evidenceBufferMb = N * ((ev.frameRetentionSec / f) * S) / 1024;
  const engineRamMb = frameBufferMb + storiesBufferMb + evidenceBufferMb + 200;
  const engineCpu = Math.max(2, Math.ceil(N / 8));

  // --- BFF ---
  const bffCpu = Math.max(1, Math.ceil(N / 16));
  const bffRamMb = 256 + N * 8;

  // --- PostgreSQL ---
  const eventSizePgKb = 9.4;
  const postgresStorageGb =
    (N * eventRatePerCamera * general.operatingHours * 365 * general.retentionYears * eventSizePgKb) /
    1e6;
  const postgresCpu = Math.max(1, Math.ceil(N / 16));
  const postgresRamMb = Math.max(512, 256 + N * 16);

  // --- MinIO ---
  // Evidence clip size derived from pre/post seconds and camera bitrate.
  // clip_size_mb = (preSeconds + postSeconds) × bitrate_Mbps / 8
  // Plus ~0.05 MB metadata (JSON detection result, thumbnails).
  const clipDurationSec = ev.preSeconds + ev.postSeconds;
  const eventSizeMinioMb = (clipDurationSec * cam.bitrateRtsp) / 8 + 0.05;
  const minioStorageGb =
    (N * eventRatePerCamera * general.operatingHours * 365 * general.retentionYears * eventSizeMinioMb) /
    1000;
  const minioCpu = 0.5;
  const minioRamMb = 512;

  // --- MediaMTX ---
  const mediamtxStorageGb = (N * cam.bitrateRtsp * ev.recordingRetentionMin * 60) / 8 / 1000;
  const mediamtxCpu = Math.max(1, Math.ceil(N / 8));
  const mediamtxRamMb = N * 16 + 128;

  // --- vLLM ---
  // vLLM server overhead: 2 cores for the Python process (inference runs on GPU)
  const vllmVramGb = Math.max(models.vlmVram, models.llmVram ?? 0);
  const vllmCpu = 2;
  const vllmRamGb = Math.max(4, vllmVramGb > 0 ? vllmVramGb + 4 : 8);

  // --- Network ---
  // Ingress: N × bitrate (cameras→MediaMTX) + internal proxy: N × bitrate (MediaMTX→engine)
  // Egress: viewers × bitrate (streamed at camera bitrate, no transcoding assumed)
  const bandwidthMbps = N * cam.bitrateRtsp * 2 + ev.concurrentViewers * cam.bitrateRtsp;

  // --- Totals ---
  const totalCpu = engineCpu + bffCpu + 0.1 + postgresCpu + 0.5 + minioCpu + mediamtxCpu + vllmCpu;
  const totalRamGb =
    (engineRamMb + bffRamMb + 64 + postgresRamMb + 256 + minioRamMb + mediamtxRamMb) / 1024 +
    vllmRamGb;
  const totalStorageGb = postgresStorageGb + minioStorageGb + mediamtxStorageGb + 2; // +2 for OS/apps

  return {
    engineCpu,
    engineRamMb: Math.round(engineRamMb),
    bffCpu,
    bffRamMb: Math.round(bffRamMb),
    webCpu: 0.1,
    webRamMb: 64,
    postgresCpu,
    postgresRamMb: Math.round(postgresRamMb),
    postgresStorageGb: Math.round(postgresStorageGb * 10) / 10,
    natsCpu: 0.5,
    natsRamMb: 256,
    minioCpu,
    minioRamMb,
    minioStorageGb: Math.round(minioStorageGb * 10) / 10,
    mediamtxCpu,
    mediamtxRamMb: Math.round(mediamtxRamMb),
    mediamtxStorageGb: Math.round(mediamtxStorageGb * 10) / 10,
    vllmCpu,
    vllmRamGb: Math.round(vllmRamGb * 10) / 10,
    vllmVramGb,
    totalCpu: Math.round(totalCpu * 10) / 10,
    totalRamGb: Math.round(totalRamGb * 10) / 10,
    totalStorageGb: Math.round(totalStorageGb * 10) / 10,
    bandwidthMbps: Math.round(bandwidthMbps * 10) / 10,
    tokensVlmPerHour: Math.round(tokensVlmPerHour),
    tokensLlmPerHour: Math.round(tokensLlmPerHour),
    totalTokensPerHour: Math.round(tokensVlmPerHour + tokensLlmPerHour),
    callsVlmPerHour: Math.round(callsVlmPerHour),
    callsLlmPerHour: Math.round(callsLlmPerHour),
    rpsVlm: Math.round(rpsVlm * 100) / 100,
    rpsLlm: Math.round(rpsLlm * 100) / 100,
    maxCamerasGpu,
    gpuTotalTokS: Math.round(totalGpuTokS),
    gpuUtilizationPct: Math.round(gpuUtil),
    estimatedLatencySec: Math.round(latency * 10) / 10,
    eventRateTotal: Math.round(totalEventRate * 10) / 10,
    promptGroups,
    totalEvents,
    vlmBatchesForStories,
    eventClipSizeMb: Math.round(eventSizeMinioMb * 100) / 100,
    vlmInputTokensPerCall,
    vlmOutputTokensPerCall,
    llmInputTokensPerCall,
    llmOutputTokensPerCall,
  };
}

export function calculateCosts(
  state: ProjectState,
  infra: InfraRequirements,
): CostBreakdown {
  const { hardware, extras, opex, general, cameras } = state;
  const N = cameras.total;

  const capexHardware =
    hardware.reduce((s, h) => s + h.priceUsd * h.quantity, 0) +
    extras.reduce((s, e) => s + e.priceUsd * e.quantity, 0);
  const capexEngineering = opex.engineeringHours * opex.engineeringRate;
  const capexTotal = capexHardware + capexEngineering;

  const totalWatts =
    hardware.reduce((s, h) => s + h.tdpWatts * h.quantity, 0) +
    extras.reduce((s, e) => s + e.watts * e.quantity, 0);
  const kwhMonth = (totalWatts * opex.operatingHoursPerDay * 30) / 1000 * opex.pue;
  const opexEnergyMonth = kwhMonth * opex.electricityCostKwh;

  const opexTotalMonth =
    opexEnergyMonth +
    opex.internetCostMonth +
    opex.supportCostMonth +
    opex.licenseCostMonth +
    opex.thirdPartyLicensesMonth;

  const horizonMonths1 = 12;
  const horizonMonths3 = 36;
  const horizonMonths5 = 60;

  const tco1 = capexTotal + opexTotalMonth * horizonMonths1;
  const tco3 = capexTotal + opexTotalMonth * horizonMonths3;
  const tco5 = capexTotal + opexTotalMonth * horizonMonths5;

  const amortizationMonths = general.retentionYears * 12;
  const costPerCameraMonth =
    N > 0 ? opexTotalMonth / N + capexTotal / amortizationMonths / N : 0;
  const totalEventsMonth = infra.eventRateTotal * general.operatingHours * 30;
  const costPerEvent =
    totalEventsMonth > 0
      ? (opexTotalMonth + capexTotal / amortizationMonths) / totalEventsMonth
      : 0;

  return {
    capexHardware: Math.round(capexHardware),
    capexEngineering: Math.round(capexEngineering),
    capexTotal: Math.round(capexTotal),
    opexEnergyMonth: Math.round(opexEnergyMonth * 100) / 100,
    opexInternetMonth: opex.internetCostMonth,
    opexSupportMonth: opex.supportCostMonth,
    opexLicenseMonth: opex.licenseCostMonth,
    opexThirdPartyMonth: opex.thirdPartyLicensesMonth,
    opexTotalMonth: Math.round(opexTotalMonth * 100) / 100,
    tco1Year: Math.round(tco1),
    tco3Year: Math.round(tco3),
    tco5Year: Math.round(tco5),
    costPerCameraMonth: Math.round(costPerCameraMonth * 100) / 100,
    costPerEvent: Math.round(costPerEvent * 1000) / 1000,
    totalWatts,
  };
}

export function calculateCloudCost(
  infra: InfraRequirements,
  general: { operatingHours: number },
  inputPerMTok: number,
  outputPerMTok: number,
): number {
  const hoursMonth = general.operatingHours * 30;
  const vlmInputTokensMonth = infra.callsVlmPerHour * infra.vlmInputTokensPerCall * hoursMonth;
  const vlmOutputTokensMonth = infra.callsVlmPerHour * infra.vlmOutputTokensPerCall * hoursMonth;
  const llmInputTokensMonth = infra.callsLlmPerHour * infra.llmInputTokensPerCall * hoursMonth;
  const llmOutputTokensMonth = infra.callsLlmPerHour * infra.llmOutputTokensPerCall * hoursMonth;

  const totalInput = vlmInputTokensMonth + llmInputTokensMonth;
  const totalOutput = vlmOutputTokensMonth + llmOutputTokensMonth;

  return (totalInput / 1e6) * inputPerMTok + (totalOutput / 1e6) * outputPerMTok;
}
