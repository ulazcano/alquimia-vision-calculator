import type {
  ProjectState,
  InfraRequirements,
  CostBreakdown,
  HardwareItem,
  ExtraItem,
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
  const totalGpuTokS = Math.min(models.vlmOutputTokS, models.llmOutputTokS) || models.vlmOutputTokS || models.llmOutputTokS;
  const maxCamerasGpuRaw = totalGpuTokS > 0 ? totalGpuTokS / tokPerSecPerCamera : 999;
  const maxCamerasGpu = Math.round(maxCamerasGpuRaw * 10) / 10;
  const gpuUtil = maxCamerasGpuRaw > 0 ? Math.round((N / maxCamerasGpuRaw) * 100) : (N > 0 ? 999 : 0);

  // --- Latency ---
  // With multiple groups, latency increases: each group adds a VLM+LLM cycle
  const latency = promptGroups * ((Bf * f) + (Bf * models.vlmLatency)) + (Bs * f) + models.llmLatency;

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
  const eventSizeMinioMb = 1.35;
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
  const bandwidthMbps = N * cam.bitrateRtsp * 2 + ev.concurrentViewers * 2;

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
    gpuUtilizationPct: Math.round(gpuUtil),
    estimatedLatencySec: Math.round(latency * 10) / 10,
    eventRateTotal: Math.round(totalEventRate * 10) / 10,
    promptGroups,
    totalEvents,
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

  const costPerCameraMonth =
    N > 0 ? opexTotalMonth / N + capexTotal / horizonMonths3 / N : 0;
  const totalEventsMonth = infra.eventRateTotal * general.operatingHours * 30;
  const costPerEvent =
    totalEventsMonth > 0
      ? (opexTotalMonth + capexTotal / horizonMonths3) / totalEventsMonth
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
  const vlmInputTokensMonth = infra.callsVlmPerHour * (infra.tokensVlmPerHour / (infra.callsVlmPerHour || 1) - 115) * general.operatingHours * 30;
  const vlmOutputTokensMonth = infra.callsVlmPerHour * 115 * general.operatingHours * 30;
  const llmInputTokensMonth = infra.callsLlmPerHour * ((infra.tokensLlmPerHour / (infra.callsLlmPerHour || 1)) - 60) * general.operatingHours * 30;
  const llmOutputTokensMonth = infra.callsLlmPerHour * 60 * general.operatingHours * 30;

  const totalInput = vlmInputTokensMonth + llmInputTokensMonth;
  const totalOutput = vlmOutputTokensMonth + llmOutputTokensMonth;

  return (totalInput / 1e6) * inputPerMTok + (totalOutput / 1e6) * outputPerMTok;
}
