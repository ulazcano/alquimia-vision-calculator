import { useState } from "react";
import type {
  ProjectState,
  InfraRequirements,
  EventDefinition,
} from "./types";
import { URGENCY_PRESETS, MODEL_CATALOG, vlmModels, llmModels, lookupPerf, detectGpuKey } from "./defaults";
import { getFrameSizeKb } from "./calculations";
import {
  Label,
  NumField,
  TextInput,
  Select,
  SectionHeader,
  InfoCard,
  Alert,
  Badge,
  Tip,
  fmt,
  fmtGb,
} from "./ui";

interface Props {
  state: ProjectState;
  patch: (partial: Partial<ProjectState>) => void;
  infra: InfraRequirements;
}

/* ------------------------------------------------------------------ */
/*  Component                                                         */
/* ------------------------------------------------------------------ */

export default function Tab1({ state, patch, infra }: Props) {
  const { general, events, cameras, pipeline, models, evidence } = state;
  const [expandedEvents, setExpandedEvents] = useState<Set<string>>(new Set());

  /* ---------- updaters ---------- */

  const patchGeneral = (partial: Partial<typeof general>) =>
    patch({ general: { ...general, ...partial } });

  const patchCameras = (partial: Partial<typeof cameras>) =>
    patch({ cameras: { ...cameras, ...partial } });

  const patchPipeline = (partial: Partial<typeof pipeline>) =>
    patch({ pipeline: { ...pipeline, ...partial } });

  const patchModels = (partial: Partial<typeof models>) =>
    patch({ models: { ...models, ...partial } });

  const patchEvidence = (partial: Partial<typeof evidence>) =>
    patch({ evidence: { ...evidence, ...partial } });

  const updateEvent = (id: string, partial: Partial<EventDefinition>) => {
    const updated = events.map((e) => (e.id === id ? { ...e, ...partial } : e));

    // If urgency changed, also update pipeline from preset
    if (partial.urgency) {
      const preset = URGENCY_PRESETS[partial.urgency];
      patch({
        events: updated,
        pipeline: { ...pipeline, ...preset },
      });
    } else {
      patch({ events: updated });
    }
  };

  const addEvent = () => {
    const newEvt: EventDefinition = {
      id: crypto.randomUUID(),
      name: "",
      observationPrompt: "",
      decisionPrompt: "",
      estimatedFrequency: 1,
      urgency: "medium",
    };
    patch({ events: [...events, newEvt] });
  };

  const removeEvent = (id: string) => {
    patch({ events: events.filter((e) => e.id !== id) });
    setExpandedEvents((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedEvents((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  /* ---------- derived ---------- */

  const frameSizeKb = getFrameSizeKb(cameras.resolution, cameras.jpegQuality);
  const f = pipeline.frameInterval;
  const Bf = pipeline.frameBatchSize;
  const Bs = pipeline.storiesBatchSize;
  const N = cameras.total;

  const vlmAccTime = Bf * f;
  const vlmCallsHour = N > 0 ? Math.round((3600 / f) * N) : 0;
  const llmCallsHour = N > 0 ? Math.round((3600 / (f * Bs)) * N) : 0;

  /* ---------- GPU util color ---------- */

  const gpuColor =
    infra.gpuUtilizationPct > 85
      ? "red"
      : infra.gpuUtilizationPct > 70
        ? "yellow"
        : "green";

  const gpuBg =
    gpuColor === "red"
      ? "bg-red-500"
      : gpuColor === "yellow"
        ? "bg-amber-500"
        : "bg-green-500";

  const gpuCardBorder =
    gpuColor === "red"
      ? "border-red-300"
      : gpuColor === "yellow"
        ? "border-amber-300"
        : "border-green-300";

  const gpuCardBg =
    gpuColor === "red"
      ? "bg-red-50"
      : gpuColor === "yellow"
        ? "bg-amber-50"
        : "bg-green-50";

  /* ---------- alerts ---------- */

  const alerts: { level: "red" | "yellow" | "green"; message: string }[] = [];

  if (infra.gpuUtilizationPct > 100)
    alerts.push({
      level: "red",
      message: `GPU utilization is ${infra.gpuUtilizationPct}% — exceeds capacity. Reduce cameras or increase frame interval.`,
    });
  else if (infra.gpuUtilizationPct > 85)
    alerts.push({
      level: "yellow",
      message: `GPU utilization is ${infra.gpuUtilizationPct}% — approaching capacity limit.`,
    });

  if (infra.estimatedLatencySec > 60)
    alerts.push({
      level: "yellow",
      message: `Estimated latency is ${infra.estimatedLatencySec}s — may be too high for real-time use cases.`,
    });

  if (infra.totalStorageGb > 2000)
    alerts.push({
      level: "yellow",
      message: `Total storage requirement is ${fmt(Math.round(infra.totalStorageGb))} GB (${(infra.totalStorageGb / 1000).toFixed(1)} TB) — consider external storage or shorter retention.`,
    });

  if (models.vlmVram > 0) {
    const totalHwVram = state.hardware.reduce(
      (s, h) => s + (h.unifiedMemory ? h.ramGb : h.gpuVram) * h.quantity,
      0,
    );
    if (totalHwVram > 0 && models.vlmVram > totalHwVram)
      alerts.push({
        level: "red",
        message: `Model requires ${models.vlmVram} GB VRAM but hardware provides only ${totalHwVram} GB.`,
      });
  }

  // Unified memory: check that total RAM (including vLLM) fits in the shared pool
  const hasUnifiedMemory = state.hardware.some((h) => h.unifiedMemory);
  if (hasUnifiedMemory) {
    const unifiedPool = state.hardware.reduce(
      (s, h) => s + (h.unifiedMemory ? h.ramGb * h.quantity : 0),
      0,
    );
    if (unifiedPool > 0 && infra.totalRamGb > unifiedPool) {
      alerts.push({
        level: "red",
        message: `Unified memory: total RAM required (${infra.totalRamGb} GB) exceeds the shared ${unifiedPool} GB pool (CPU + GPU share the same memory).`,
      });
    } else if (unifiedPool > 0 && infra.totalRamGb > unifiedPool * 0.85) {
      alerts.push({
        level: "yellow",
        message: `Unified memory: RAM usage at ${Math.round((infra.totalRamGb / unifiedPool) * 100)}% of ${unifiedPool} GB shared pool. CPU and GPU compete for the same memory.`,
      });
    }
  }

  if (alerts.length === 0)
    alerts.push({ level: "green", message: "All parameters within normal limits." });

  /* helper to map alert level to Alert component level */
  const alertLevelMap = (level: "red" | "yellow" | "green") =>
    level === "red" ? "error" : level === "yellow" ? "warning" : "success";

  /* ================================================================ */
  /*  RENDER                                                          */
  /* ================================================================ */

  return (
    <div className="space-y-8">
      {/* ============================================================ */}
      {/*  SECTION A: Case Definition                                  */}
      {/* ============================================================ */}
      <section>
        <SectionHeader label="A. Case Definition" />

        {/* --- A1. General Info --- */}
        <div className="card rounded-lg p-4 mb-6" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text-secondary)" }}>
            A1. General Info
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <Label text="Project Name" tip="Identifier for this sizing project">
              <TextInput
                value={general.projectName}
                onChange={(v) => patchGeneral({ projectName: v })}
              />
            </Label>
            <Label text="Client" tip="Client or organization name for this project">
              <TextInput
                value={general.client}
                onChange={(v) => patchGeneral({ client: v })}
              />
            </Label>
            <Label text="Location" tip="Physical location or site where the system will be deployed">
              <TextInput
                value={general.location}
                onChange={(v) => patchGeneral({ location: v })}
              />
            </Label>
            <Label text="Retention (years)" tip="How many years to store event evidence. Affects MinIO and PostgreSQL storage. Default: 3, Range: 1-10">
              <NumField
                value={general.retentionYears}
                onChange={(v) => patchGeneral({ retentionYears: v })}
                min={1}
                max={10}
                step={1}
              />
            </Label>
            <Label text="Operating Hours (1-24)" tip="Hours per day the system is active. 24 = always on. Affects token consumption and storage growth. Range: 1-24">
              <NumField
                value={general.operatingHours}
                onChange={(v) => patchGeneral({ operatingHours: v })}
                min={1}
                max={24}
                step={1}
              />
            </Label>
          </div>
        </div>

        {/* --- A2. Events Table --- */}
        <div className="card rounded-lg p-4 mb-6" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text-secondary)" }}>
            A2. Events
          </h3>

          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b" style={{ color: "var(--color-text-secondary)", borderColor: "var(--color-border)" }}>
                <th className="pb-2 pr-2 w-8"></th>
                <th className="pb-2 pr-2">
                  <span className="flex items-center gap-1.5">Name <Tip text="Short name for the event to detect (e.g. 'Person with hood')" /></span>
                </th>
                <th className="pb-2 pr-2 w-32">
                  <span className="flex items-center gap-1.5">Freq (evt/hr/cam) <Tip text="Expected events per hour per camera for this event type. Total = freq × cameras. Range: 0.1-50" /></span>
                </th>
                <th className="pb-2 pr-2 w-32">
                  <span className="flex items-center gap-1.5">Urgency <Tip text="Detection urgency. Critical=fastest response (<10s), Low=most efficient. Auto-adjusts pipeline parameters" /></span>
                </th>
                <th className="pb-2 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {events.map((evt) => (
                <EventRow
                  key={evt.id}
                  evt={evt}
                  expanded={expandedEvents.has(evt.id)}
                  onToggle={() => toggleExpand(evt.id)}
                  onChange={(p) => updateEvent(evt.id, p)}
                  onRemove={() => removeEvent(evt.id)}
                  canRemove={events.length > 1}
                />
              ))}
            </tbody>
          </table>

          <div className="mt-3 flex items-center justify-between">
            <button
              onClick={addEvent}
              className="text-sm font-medium"
              style={{ color: "var(--color-primary)" }}
            >
              + Add Event
            </button>
            <span className="text-sm" style={{ color: "var(--color-text-secondary)" }}>
              {events.length} event{events.length !== 1 ? "s" : ""} monitored by{" "}
              <span className="font-semibold" style={{ color: "var(--color-text)" }}>
                {cameras.total} cameras
              </span>
            </span>
          </div>
        </div>

        {/* --- A3. Camera Config --- */}
        <div className="card rounded-lg p-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text-secondary)" }}>
            A3. Camera Configuration
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <Label text="Number of cameras" tip="Total cameras in the deployment. All events are monitored by all cameras. Range: 1-500">
              <NumField
                value={cameras.total}
                onChange={(v) => patchCameras({ total: v })}
                min={1}
                max={500}
                step={1}
              />
            </Label>
            <Label text="Resolution" tip="Camera capture resolution. Higher = more tokens, more bandwidth, better detection. Default: 1280x720">
              <Select
                value={cameras.resolution}
                onChange={(v) =>
                  patchCameras({
                    resolution: v as typeof cameras.resolution,
                  })
                }
                options={[
                  { value: "640x480", label: "640x480" },
                  { value: "1280x720", label: "1280x720" },
                  { value: "1920x1080", label: "1920x1080" },
                ]}
              />
            </Label>
            <Label text={`JPEG Quality (${cameras.jpegQuality})`} tip="JPEG compression quality. Higher = larger frames, more detail. Default: 85, Range: 50-95">
              <input
                type="range"
                className="w-full"
                min={50}
                max={95}
                step={5}
                value={cameras.jpegQuality}
                onChange={(e) =>
                  patchCameras({ jpegQuality: Number(e.target.value) })
                }
              />
            </Label>
            <Label text="Bitrate RTSP (Mbps)" tip="Estimated bitrate of the RTSP stream. Affects network bandwidth and recording storage. Default: 2.5 Mbps">
              <NumField
                value={cameras.bitrateRtsp}
                onChange={(v) => patchCameras({ bitrateRtsp: v })}
                step={0.5}
                min={0}
                max={50}
                decimals={1}
              />
            </Label>
            <Label text="Protocol" tip="Camera connection protocol. RTSP for IP cameras, Local for USB, Video for file-based sources">
              <Select
                value={cameras.protocol}
                onChange={(v) =>
                  patchCameras({
                    protocol: v as typeof cameras.protocol,
                  })
                }
                options={[
                  { value: "rtsp", label: "RTSP" },
                  { value: "local", label: "Local" },
                  { value: "video", label: "Video" },
                ]}
              />
            </Label>
            <Label text="Integrations" tip="Number of external integrations (webhooks, APIs) per camera. Default: 0">
              <NumField
                value={cameras.integrations}
                onChange={(v) => patchCameras({ integrations: v })}
                min={0}
                max={100}
                step={1}
              />
            </Label>
            <Label text="Events per prompt" tip="Max events analyzed in a single VLM/LLM call. Every 12 events creates an additional prompt group that multiplies GPU cost. Default: 12, Range: 1-20">
              <NumField
                value={cameras.eventsPerPrompt}
                onChange={(v) => patchCameras({ eventsPerPrompt: v })}
                min={1}
                max={20}
                step={1}
              />
            </Label>
          </div>
          <div className="mt-3 flex items-center gap-4 text-xs" style={{ color: "var(--color-text-secondary)" }}>
            <span>
              Frame size: <span className="font-semibold">{frameSizeKb} KB</span>
            </span>
            <span>
              Events: <span className="font-semibold">{infra.totalEvents}</span>
            </span>
            <span>
              Prompt groups: <span className="font-semibold" style={{ color: infra.promptGroups > 1 ? "var(--color-warning)" : "var(--color-text)" }}>
                {infra.promptGroups}
              </span>
              {infra.promptGroups > 1 && (
                <span style={{ color: "var(--color-warning)" }}> ({infra.promptGroups}x GPU cost)</span>
              )}
            </span>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/*  SECTION B: Pipeline Parameters                              */}
      {/* ============================================================ */}
      <section>
        <SectionHeader label="B. Pipeline Parameters" />

        {/* --- B1. Sampling & Buffers --- */}
        <div className="card rounded-lg p-4 mb-6" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text-secondary)" }}>
            B1. Sampling & Buffers
          </h3>
          <div className="grid grid-cols-5 gap-4 mb-4">
            <Label text="Frame Interval (s)" tip="Seconds between frame captures. Lower = faster detection but more GPU load. Default: 2.0s, Range: 0.5-10">
              <NumField
                value={pipeline.frameInterval}
                onChange={(v) => patchPipeline({ frameInterval: v })}
                step={0.5}
                min={0.5}
                max={10}
                decimals={1}
              />
            </Label>
            <Label text="Frame Batch Size" tip="Frames accumulated before sending to VLM. Lower = faster detection, more API calls. Default: 3, Range: 1-20">
              <NumField
                value={pipeline.frameBatchSize}
                onChange={(v) => patchPipeline({ frameBatchSize: v })}
                min={1}
                max={20}
                step={1}
              />
            </Label>
            <Label text="Frame Buffer Max" tip="Maximum frames held in the buffer before dropping. Prevents memory overflow. Default: 10, Range: 1-100">
              <NumField
                value={pipeline.frameBufferMaxSize}
                onChange={(v) => patchPipeline({ frameBufferMaxSize: v })}
                min={1}
                max={100}
                step={1}
              />
            </Label>
            <Label text="Stories Batch Size" tip="Stories accumulated before sending to LLM. Lower = faster detection, more API calls. Default: 2, Range: 1-10">
              <NumField
                value={pipeline.storiesBatchSize}
                onChange={(v) => patchPipeline({ storiesBatchSize: v })}
                min={1}
                max={10}
                step={1}
              />
            </Label>
            <Label text="Stories Buffer Max" tip="Maximum stories held in buffer before dropping. Prevents memory overflow. Default: 5, Range: 1-50">
              <NumField
                value={pipeline.storiesBufferMaxSize}
                onChange={(v) => patchPipeline({ storiesBufferMaxSize: v })}
                min={1}
                max={50}
                step={1}
              />
            </Label>
          </div>

          {/* Calculated indicators */}
          <div className="grid grid-cols-3 gap-3">
            {infra.promptGroups > 1 && (
              <InfoCard label={`Prompt groups (${infra.totalEvents} events ÷ ${cameras.eventsPerPrompt}/prompt)`} value={`${infra.promptGroups}x multiplier`} />
            )}
            <InfoCard label="VLM accumulation time" value={`${vlmAccTime}s`} />
            <InfoCard label="VLM calls/hour" value={fmt(vlmCallsHour)} />
            <InfoCard label="LLM calls/hour" value={fmt(llmCallsHour)} />
            <InfoCard label="Tokens VLM/hour" value={fmt(infra.tokensVlmPerHour)} />
            <InfoCard label="Tokens LLM/hour" value={fmt(infra.tokensLlmPerHour)} />
            <InfoCard label="Estimated latency" value={`${infra.estimatedLatencySec}s`} />
            <InfoCard label="Evidence clip size" value={`${infra.eventClipSizeMb} MB`} />
          </div>
        </div>

        {/* --- B2. AI Models --- */}
        <ModelSection state={state} patchModels={patchModels} />

        {/* --- B3. Evidence & Retention --- */}
        <div className="card rounded-lg p-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text-secondary)" }}>
            B3. Evidence & Retention
          </h3>
          <div className="grid grid-cols-5 gap-4">
            <Label text="Pre-seconds" tip="Seconds of video before the event in evidence clips. Default: 3">
              <NumField
                value={evidence.preSeconds}
                onChange={(v) => patchEvidence({ preSeconds: v })}
                min={0}
                max={60}
                step={1}
              />
            </Label>
            <Label text="Post-seconds" tip="Seconds of video after the event in evidence clips. Default: 3">
              <NumField
                value={evidence.postSeconds}
                onChange={(v) => patchEvidence({ postSeconds: v })}
                min={0}
                max={60}
                step={1}
              />
            </Label>
            <Label text="Recording Retention (min)" tip="Minutes of rolling video kept by MediaMTX for clip extraction. Default: 30 min">
              <NumField
                value={evidence.recordingRetentionMin}
                onChange={(v) => patchEvidence({ recordingRetentionMin: v })}
                min={1}
                max={1440}
                step={1}
              />
            </Label>
            <Label text="Frame Retention (s)" tip="Seconds to keep captured frames in temporary storage before cleanup. Default: 120s">
              <NumField
                value={evidence.frameRetentionSec}
                onChange={(v) => patchEvidence({ frameRetentionSec: v })}
                min={1}
                max={3600}
                step={1}
              />
            </Label>
            <Label text="Concurrent Viewers" tip="Users watching live video simultaneously. Affects egress bandwidth. Default: 2">
              <NumField
                value={evidence.concurrentViewers}
                onChange={(v) => patchEvidence({ concurrentViewers: v })}
                min={0}
                max={100}
                step={1}
              />
            </Label>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/*  SECTION C: Results                                          */}
      {/* ============================================================ */}
      <section>
        <SectionHeader label="C. Results" />

        {/* --- C1. Summary Cards --- */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          {/* GPU */}
          <div
            className={`rounded-lg border p-4 shadow-sm ${gpuCardBg} ${gpuCardBorder}`}
          >
            <p className="text-xs font-medium uppercase mb-1" style={{ color: "var(--color-text-secondary)" }}>
              GPU
            </p>
            <p className="text-2xl font-bold">
              {infra.maxCamerasGpu}{" "}
              <span className="text-sm font-normal" style={{ color: "var(--color-text-secondary)" }}>
                max cameras
              </span>
            </p>
            <p className="text-sm mt-1">{infra.gpuUtilizationPct}% utilized</p>
          </div>

          {/* Compute */}
          <div className="card rounded-lg p-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
            <p className="text-xs font-medium uppercase mb-1" style={{ color: "var(--color-text-secondary)" }}>
              Compute
            </p>
            <p className="text-2xl font-bold">
              {infra.totalCpu}{" "}
              <span className="text-sm font-normal" style={{ color: "var(--color-text-secondary)" }}>cores</span>
            </p>
            <p className="text-sm mt-1" style={{ color: "var(--color-text-secondary)" }}>
              {infra.totalRamGb} GB RAM
            </p>
          </div>

          {/* Storage */}
          <div className="card rounded-lg p-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
            <p className="text-xs font-medium uppercase mb-1" style={{ color: "var(--color-text-secondary)" }}>
              Storage
            </p>
            <p className="text-2xl font-bold">
              {fmt(Math.round(infra.totalStorageGb))}{" "}
              <span className="text-sm font-normal" style={{ color: "var(--color-text-secondary)" }}>GB</span>
            </p>
            <p className="text-sm mt-1" style={{ color: "var(--color-text-secondary)" }}>
              over {general.retentionYears} year
              {general.retentionYears !== 1 ? "s" : ""}
            </p>
          </div>

          {/* Network */}
          <div className="card rounded-lg p-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
            <p className="text-xs font-medium uppercase mb-1" style={{ color: "var(--color-text-secondary)" }}>
              Network
            </p>
            <p className="text-2xl font-bold">
              {infra.bandwidthMbps}{" "}
              <span className="text-sm font-normal" style={{ color: "var(--color-text-secondary)" }}>Mbps</span>
            </p>
          </div>
        </div>

        {/* --- C2. Component Breakdown Table --- */}
        <div className="card rounded-lg p-4 mb-6" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text-secondary)" }}>
            C2. Component Breakdown
          </h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b" style={{ color: "var(--color-text-secondary)", borderColor: "var(--color-border)" }}>
                <th className="pb-2 pr-2">Component</th>
                <th className="pb-2 pr-2 text-right">CPU</th>
                <th className="pb-2 pr-2 text-right">RAM</th>
                <th className="pb-2 text-right">Storage</th>
              </tr>
            </thead>
            <tbody>
              {[
                {
                  name: "Engine",
                  cpu: infra.engineCpu,
                  ram: `${fmtGb(infra.engineRamMb)} GB`,
                  storage: "-",
                },
                {
                  name: "BFF",
                  cpu: infra.bffCpu,
                  ram: `${fmtGb(infra.bffRamMb)} GB`,
                  storage: "-",
                },
                {
                  name: "Web",
                  cpu: infra.webCpu,
                  ram: `${fmtGb(infra.webRamMb)} GB`,
                  storage: "-",
                },
                {
                  name: "PostgreSQL",
                  cpu: infra.postgresCpu,
                  ram: `${fmtGb(infra.postgresRamMb)} GB`,
                  storage: `${infra.postgresStorageGb} GB`,
                },
                {
                  name: "NATS",
                  cpu: infra.natsCpu,
                  ram: `${fmtGb(infra.natsRamMb)} GB`,
                  storage: "-",
                },
                {
                  name: "MinIO",
                  cpu: infra.minioCpu,
                  ram: `${fmtGb(infra.minioRamMb)} GB`,
                  storage: `${infra.minioStorageGb} GB`,
                },
                {
                  name: "MediaMTX",
                  cpu: infra.mediamtxCpu,
                  ram: `${fmtGb(infra.mediamtxRamMb)} GB`,
                  storage: `${infra.mediamtxStorageGb} GB`,
                },
                {
                  name: "vLLM",
                  cpu: infra.vllmCpu,
                  ram: `${infra.vllmRamGb} GB`,
                  storage: "-",
                },
              ].map((row) => (
                <tr key={row.name} className="border-b" style={{ borderColor: "var(--color-border)" }}>
                  <td className="py-2 pr-2">{row.name}</td>
                  <td className="py-2 pr-2 text-right">{row.cpu}</td>
                  <td className="py-2 pr-2 text-right">{row.ram}</td>
                  <td className="py-2 text-right">{row.storage}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="py-2 pr-2">TOTAL</td>
                <td className="py-2 pr-2 text-right">{infra.totalCpu}</td>
                <td className="py-2 pr-2 text-right">
                  {infra.totalRamGb} GB
                </td>
                <td className="py-2 text-right">
                  {fmt(Math.round(infra.totalStorageGb))} GB
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* --- C3. GPU Throughput Validation --- */}
        <div className="card rounded-lg p-4 mb-6" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text-secondary)" }}>
            C3. GPU Throughput Validation
          </h3>

          {/* Progress bar */}
          <div className="mb-3">
            <div className="flex justify-between text-xs mb-1" style={{ color: "var(--color-text-secondary)" }}>
              <span>GPU Utilization</span>
              <span>{infra.gpuUtilizationPct}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${gpuBg}`}
                style={{
                  width: `${Math.min(infra.gpuUtilizationPct, 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4 text-sm">
            <div>
              <span style={{ color: "var(--color-text-secondary)" }}>Required VLM req/s:</span>{" "}
              <span className="font-medium">{infra.rpsVlm}</span>
            </div>
            <div>
              <span style={{ color: "var(--color-text-secondary)" }}>Required LLM req/s:</span>{" "}
              <span className="font-medium">{infra.rpsLlm}</span>
            </div>
            <div>
              <span style={{ color: "var(--color-text-secondary)" }}>GPU throughput (total):</span>{" "}
              <span className="font-medium">{infra.gpuTotalTokS} tok/s</span>
            </div>
            <div>
              <span style={{ color: "var(--color-text-secondary)" }}>Max cameras supported:</span>{" "}
              <span className="font-medium">{infra.maxCamerasGpu}</span>
            </div>
          </div>

          {infra.gpuUtilizationPct > 100 && (
            <div className="mt-3">
              <Alert level="error">
                GPU capacity exceeded. The system cannot handle {N} cameras at
                current settings. Reduce camera count to {infra.maxCamerasGpu} or
                increase frame interval.
              </Alert>
            </div>
          )}
          {infra.gpuUtilizationPct > 85 &&
            infra.gpuUtilizationPct <= 100 && (
              <div className="mt-3">
                <Alert level="warning">
                  GPU is near capacity. Consider reducing load for headroom.
                </Alert>
              </div>
            )}
        </div>

        {/* --- C4. Alerts --- */}
        <div className="card rounded-lg p-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text-secondary)" }}>
            C4. Alerts
          </h3>
          <div className="space-y-2">
            {alerts.map((alert, i) => (
              <Alert key={i} level={alertLevelMap(alert.level)}>
                {alert.message}
              </Alert>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ================================================================== */
/*  B2. AI Models section                                             */
/* ================================================================== */

function ModelSection({
  state,
  patchModels,
}: {
  state: ProjectState;
  patchModels: (partial: Partial<ProjectState["models"]>) => void;
}) {
  const { models, hardware } = state;

  // Detect GPU from hardware in Tab 2
  const gpuKey = hardware.length > 0 ? detectGpuKey(hardware[0].gpuName) : undefined;
  const gpuLabel = gpuKey ?? "No GPU detected";

  // Auto-resolve VLM performance
  const vlmSpec = MODEL_CATALOG[models.vlmModel];
  const vlmPerf = gpuKey ? lookupPerf(models.vlmModel, gpuKey) : undefined;

  // Auto-resolve LLM performance
  const llmSpec = MODEL_CATALOG[models.llmModel];
  const llmPerf = gpuKey ? lookupPerf(models.llmModel, gpuKey) : undefined;

  // When VLM model changes, auto-fill model properties + performance
  const onVlmModelChange = (name: string) => {
    const spec = MODEL_CATALOG[name];
    const perf = gpuKey ? lookupPerf(name, gpuKey) : undefined;
    patchModels({
      vlmModel: name,
      vlmImageTokens: spec?.imageTokens ?? models.vlmImageTokens,
      vlmVram: spec?.vram ?? models.vlmVram,
      vlmOutputTokS: perf?.outputTokS ?? models.vlmOutputTokS,
      vlmLatency: perf?.latency ?? models.vlmLatency,
    });
  };

  // When LLM model changes, auto-fill
  const onLlmModelChange = (name: string) => {
    const spec = MODEL_CATALOG[name];
    const perf = gpuKey ? lookupPerf(name, gpuKey) : undefined;
    patchModels({
      llmModel: name,
      llmVram: spec?.vram ?? models.llmVram,
      llmOutputTokS: perf?.outputTokS ?? models.llmOutputTokS,
      llmLatency: perf?.latency ?? models.llmLatency,
    });
  };

  const readOnly = !models.manualOverride;
  const dimStyle = readOnly ? { opacity: 0.6 } : {};

  return (
    <div className="card rounded-lg p-4 mb-6" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold" style={{ color: "var(--color-text-secondary)" }}>
          B2. AI Models
        </h3>
        <div className="flex items-center gap-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
          <span>GPU detectado: <strong style={{ color: "var(--color-text)" }}>{gpuLabel}</strong></span>
          <span className="mx-2">|</span>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={models.manualOverride}
              onChange={(e) => patchModels({ manualOverride: e.target.checked })}
              className="rounded"
            />
            Override manual
          </label>
        </div>
      </div>

      {/* Two-column layout: VLM left, LLM right */}
      <div className="grid grid-cols-2 gap-6">
        {/* ── VLM Column ─────────────────────────────── */}
        <div className="rounded-lg p-4" style={{ background: "var(--color-bg)", border: "1px solid var(--color-border-subtle)" }}>
          <h4 className="text-xs font-bold uppercase tracking-wide mb-3" style={{ color: "var(--color-primary)" }}>
            VLM — Vision Language Model
          </h4>
          <p className="text-xs mb-3" style={{ color: "var(--color-text-muted)" }}>
            Analiza cada frame de video y genera una descripcion textual de lo observado.
          </p>

          <div className="space-y-3">
            <Label text="Modelo" tip="Vision-Language Model para analisis de frames. Debe soportar inputs de imagen (multimodal).">
              <Select
                value={vlmModels().includes(models.vlmModel) ? models.vlmModel : "__custom__"}
                onChange={(v) => v === "__custom__" ? patchModels({ vlmModel: "Custom", manualOverride: true }) : onVlmModelChange(v)}
                options={[
                  ...vlmModels().map((m) => ({ value: m, label: m })),
                  { value: "__custom__", label: "Custom" },
                ]}
              />
            </Label>

            <div className="grid grid-cols-2 gap-3" style={dimStyle}>
              <Label text="Image Tokens" tip="Tokens que consume una imagen en este modelo. Depende de la resolucion. Default: 550 para 720p. Auto-calculado desde el modelo.">
                <NumField value={models.vlmImageTokens} onChange={(v) => patchModels({ vlmImageTokens: v })} min={0} max={10000} step={10} disabled={readOnly} />
              </Label>
              <Label text="VRAM (GB)" tip="Memoria GPU requerida por el modelo VLM. Auto-calculado desde el modelo seleccionado.">
                <NumField value={models.vlmVram} onChange={(v) => patchModels({ vlmVram: v })} min={0} max={256} step={1} disabled={readOnly} />
              </Label>
              <Label text="Output tok/s" tip="Tokens de salida por segundo que genera el GPU para el VLM. Calculado segun modelo × GPU. Critico para dimensionar camaras.">
                <NumField value={models.vlmOutputTokS} onChange={(v) => patchModels({ vlmOutputTokS: v })} min={1} max={10000} step={5} disabled={readOnly} />
              </Label>
              <Label text="Latencia (s)" tip="Tiempo promedio por request VLM. Incluye prefill + generacion. Calculado segun modelo × GPU.">
                <NumField value={models.vlmLatency} onChange={(v) => patchModels({ vlmLatency: v })} min={0.1} max={60} step={0.1} decimals={1} disabled={readOnly} />
              </Label>
            </div>

            {!vlmPerf && gpuKey && vlmSpec && (
              <p className="text-xs mt-1" style={{ color: "var(--color-warning)" }}>
                No hay datos de benchmark para {models.vlmModel} en {gpuKey}. Active "Override manual" para ingresar valores.
              </p>
            )}
            {!gpuKey && (
              <p className="text-xs mt-1" style={{ color: "var(--color-warning)" }}>
                No se detecto GPU en Tab 2. Agregue hardware con GPU para auto-calcular rendimiento.
              </p>
            )}
          </div>
        </div>

        {/* ── LLM Column ─────────────────────────────── */}
        <div className="rounded-lg p-4" style={{ background: "var(--color-bg)", border: "1px solid var(--color-border-subtle)" }}>
          <h4 className="text-xs font-bold uppercase tracking-wide mb-3" style={{ color: "var(--color-primary)" }}>
            LLM — Large Language Model
          </h4>
          <p className="text-xs mb-3" style={{ color: "var(--color-text-muted)" }}>
            Analiza las observaciones acumuladas (stories) y decide si se detecto un evento.
          </p>

          <div className="space-y-3">
            <Label text="Modelo" tip="LLM para decision de eventos. Puede ser el mismo VLM (si es multimodal) u otro modelo especializado en texto.">
              <Select
                value={
                  models.llmModel === models.vlmModel
                    ? "__same__"
                    : llmModels().includes(models.llmModel)
                      ? models.llmModel
                      : "__custom__"
                }
                onChange={(v) => {
                  if (v === "__same__") {
                    const vlmP = gpuKey ? lookupPerf(models.vlmModel, gpuKey) : undefined;
                    const vlmS = MODEL_CATALOG[models.vlmModel];
                    patchModels({
                      llmModel: models.vlmModel,
                      llmVram: vlmS?.vram ?? models.vlmVram,
                      llmOutputTokS: vlmP?.outputTokS ?? models.vlmOutputTokS,
                      llmLatency: vlmP?.latency ?? models.vlmLatency,
                    });
                  } else if (v === "__custom__") {
                    patchModels({ llmModel: "Custom", manualOverride: true });
                  } else {
                    onLlmModelChange(v);
                  }
                }}
                options={[
                  { value: "__same__", label: `Mismo que VLM (${models.vlmModel})` },
                  ...llmModels().map((m) => ({ value: m, label: m })),
                  { value: "__custom__", label: "Custom" },
                ]}
              />
            </Label>

            <div className="grid grid-cols-2 gap-3" style={dimStyle}>
              <Label text="VRAM (GB)" tip="Memoria GPU requerida por el modelo LLM. Si es el mismo que VLM, comparten VRAM. Auto-calculado.">
                <NumField value={models.llmVram} onChange={(v) => patchModels({ llmVram: v })} min={0} max={256} step={1} disabled={readOnly} />
              </Label>
              <div /> {/* spacer — LLM has no image tokens */}
              <Label text="Output tok/s" tip="Tokens de salida por segundo del GPU para el LLM. Generalmente mayor que VLM (solo texto). Calculado segun modelo × GPU.">
                <NumField value={models.llmOutputTokS} onChange={(v) => patchModels({ llmOutputTokS: v })} min={1} max={10000} step={5} disabled={readOnly} />
              </Label>
              <Label text="Latencia (s)" tip="Tiempo promedio por request LLM. Generalmente menor que VLM (sin imagen). Calculado segun modelo × GPU.">
                <NumField value={models.llmLatency} onChange={(v) => patchModels({ llmLatency: v })} min={0.1} max={60} step={0.1} decimals={1} disabled={readOnly} />
              </Label>
            </div>

            {!llmPerf && gpuKey && llmSpec && models.llmModel !== models.vlmModel && (
              <p className="text-xs mt-1" style={{ color: "var(--color-warning)" }}>
                No hay datos de benchmark para {models.llmModel} en {gpuKey}. Active "Override manual" para ingresar valores.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  EventRow sub-component                                            */
/* ================================================================== */

function EventRow({
  evt,
  expanded,
  onToggle,
  onChange,
  onRemove,
  canRemove,
}: {
  evt: EventDefinition;
  expanded: boolean;
  onToggle: () => void;
  onChange: (partial: Partial<EventDefinition>) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  return (
    <>
      <tr className="border-b" style={{ borderColor: "var(--color-border)" }}>
        {/* Expand toggle */}
        <td className="py-2 pr-2">
          <button
            onClick={onToggle}
            className="text-xs"
            style={{ color: "var(--color-text-secondary)" }}
            title="Toggle prompts"
          >
            {expanded ? "\u25BC" : "\u25B6"}
          </button>
        </td>
        <td className="py-2 pr-2">
          <TextInput
            placeholder="Event name"
            value={evt.name}
            onChange={(v) => onChange({ name: v })}
          />
        </td>
        <td className="py-2 pr-2">
          <NumField
            value={evt.estimatedFrequency}
            onChange={(v) => onChange({ estimatedFrequency: v })}
            min={0}
            max={50}
            step={0.5}
            decimals={1}
          />
        </td>
        <td className="py-2 pr-2">
          <Select
            value={evt.urgency}
            onChange={(v) =>
              onChange({
                urgency: v as EventDefinition["urgency"],
              })
            }
            options={[
              { value: "critical", label: "Critical" },
              { value: "high", label: "High" },
              { value: "medium", label: "Medium" },
              { value: "low", label: "Low" },
            ]}
          />
        </td>
        <td className="py-2 text-center">
          {canRemove && (
            <button
              onClick={onRemove}
              className="font-bold text-sm"
              style={{ color: "var(--color-danger)" }}
              title="Remove event"
            >
              X
            </button>
          )}
        </td>
      </tr>

      {/* Expanded row: prompts */}
      {expanded && (
        <tr className="border-b" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-alt, var(--color-surface))" }}>
          <td></td>
          <td colSpan={5} className="py-3 pr-2">
            <div className="grid grid-cols-2 gap-4">
              <Label text="Observation Prompt" tip="VLM prompt template for observing frames. Describes what to look for in images">
                <textarea
                  className="w-full border rounded-md px-3 py-1.5 text-sm h-20 resize-y outline-none"
                  style={{ borderColor: "var(--color-border)" }}
                  value={evt.observationPrompt}
                  onChange={(e) =>
                    onChange({ observationPrompt: e.target.value })
                  }
                />
              </Label>
              <Label text="Decision Prompt" tip="LLM prompt template for deciding if an event occurred based on accumulated stories">
                <textarea
                  className="w-full border rounded-md px-3 py-1.5 text-sm h-20 resize-y outline-none"
                  style={{ borderColor: "var(--color-border)" }}
                  value={evt.decisionPrompt}
                  onChange={(e) =>
                    onChange({ decisionPrompt: e.target.value })
                  }
                />
              </Label>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
