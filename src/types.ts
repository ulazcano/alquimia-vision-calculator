export interface EventDefinition {
  id: string;
  name: string;
  observationPrompt: string;
  decisionPrompt: string;
  estimatedFrequency: number; // events per hour per camera
  urgency: "critical" | "high" | "medium" | "low";
}

export interface GeneralConfig {
  projectName: string;
  client: string;
  location: string;
  retentionYears: number;
  operatingHours: number;
}

export interface CameraConfig {
  total: number;
  resolution: "640x480" | "1280x720" | "1920x1080";
  jpegQuality: number;
  bitrateRtsp: number;
  protocol: "rtsp" | "local" | "video";
  integrations: number;
  eventsPerPrompt: number; // max events per VLM/LLM prompt group
}

export interface PipelineConfig {
  frameInterval: number;
  frameBatchSize: number;
  frameBufferMaxSize: number;
  storiesBatchSize: number;
  storiesBufferMaxSize: number;
}

export interface ModelConfig {
  vlmModel: string;
  llmModel: string;
  vlmImageTokens: number;
  vlmOutputTokS: number;
  llmOutputTokS: number;
  vlmLatency: number;
  llmLatency: number;
  vlmVram: number;
  llmVram: number;
  manualOverride: boolean;
}

export interface EvidenceConfig {
  preSeconds: number;
  postSeconds: number;
  recordingRetentionMin: number;
  frameRetentionSec: number;
  concurrentViewers: number;
}

export interface HardwareItem {
  id: string;
  name: string;
  cpuCores: number;
  gpuName: string;
  gpuVram: number;
  gpuOutputTokS: number;
  ramGb: number;
  unifiedMemory: boolean;
  storageGb: number;
  tdpWatts: number;
  priceUsd: number;
  quantity: number;
}

export interface ExtraItem {
  id: string;
  name: string;
  category: string;
  priceUsd: number;
  quantity: number;
  watts: number;
}

export interface OpexConfig {
  electricityCostKwh: number;
  pue: number;
  operatingHoursPerDay: number;
  internetCostMonth: number;
  supportCostMonth: number;
  engineeringHours: number;
  engineeringRate: number;
  licenseCostMonth: number;
  thirdPartyLicensesMonth: number;
}

export interface CloudPricing {
  name: string;
  inputPerMTok: number;
  outputPerMTok: number;
}

export interface InfraRequirements {
  engineCpu: number;
  engineRamMb: number;
  bffCpu: number;
  bffRamMb: number;
  webCpu: number;
  webRamMb: number;
  postgresCpu: number;
  postgresRamMb: number;
  postgresStorageGb: number;
  natsCpu: number;
  natsRamMb: number;
  minioCpu: number;
  minioRamMb: number;
  minioStorageGb: number;
  mediamtxCpu: number;
  mediamtxRamMb: number;
  mediamtxStorageGb: number;
  vllmCpu: number;
  vllmRamGb: number;
  vllmVramGb: number;
  totalCpu: number;
  totalRamGb: number;
  totalStorageGb: number;
  bandwidthMbps: number;
  tokensVlmPerHour: number;
  tokensLlmPerHour: number;
  totalTokensPerHour: number;
  callsVlmPerHour: number;
  callsLlmPerHour: number;
  rpsVlm: number;
  rpsLlm: number;
  maxCamerasGpu: number;
  gpuTotalTokS: number;
  gpuUtilizationPct: number;
  estimatedLatencySec: number;
  eventRateTotal: number;
  promptGroups: number;
  totalEvents: number;
  vlmBatchesForStories: number;
  eventClipSizeMb: number;
  vlmInputTokensPerCall: number;
  vlmOutputTokensPerCall: number;
  llmInputTokensPerCall: number;
  llmOutputTokensPerCall: number;
}

export interface CostBreakdown {
  capexHardware: number;
  capexEngineering: number;
  capexTotal: number;
  opexEnergyMonth: number;
  opexInternetMonth: number;
  opexSupportMonth: number;
  opexLicenseMonth: number;
  opexThirdPartyMonth: number;
  opexTotalMonth: number;
  tco1Year: number;
  tco3Year: number;
  tco5Year: number;
  costPerCameraMonth: number;
  costPerEvent: number;
  totalWatts: number;
}

export interface ProjectState {
  general: GeneralConfig;
  events: EventDefinition[];
  cameras: CameraConfig;
  pipeline: PipelineConfig;
  models: ModelConfig;
  evidence: EvidenceConfig;
  hardware: HardwareItem[];
  extras: ExtraItem[];
  opex: OpexConfig;
  cloudPricing: CloudPricing[];
}
