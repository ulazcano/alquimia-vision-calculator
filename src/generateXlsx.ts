import * as ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import type { ProjectState, InfraRequirements, CostBreakdown } from "./types";

// ── Styles ──────────────────────────────────────────────────────────
const HEADER_FILL: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF1B2A4A" },
};
const HEADER_FONT: Partial<ExcelJS.Font> = {
  name: "Calibri",
  bold: true,
  color: { argb: "FFFFFFFF" },
  size: 11,
};
const SECTION_FILL: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE8EDF5" },
};
const SECTION_FONT: Partial<ExcelJS.Font> = {
  name: "Calibri",
  bold: true,
  color: { argb: "FF1B2A4A" },
  size: 12,
};
const PARAM_FILL: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFFFF9E6" },
};
const CALC_FILL: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE8F5E9" },
};
const TOTAL_FILL: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFD6E4F0" },
};
const TOTAL_FONT: Partial<ExcelJS.Font> = {
  name: "Calibri",
  bold: true,
  size: 11,
};
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin" },
  bottom: { style: "thin" },
  left: { style: "thin" },
  right: { style: "thin" },
};

const USD_FMT2 = "$#,##0";
const USD_FMT_DEC = "$#,##0.00";
const PCT_FMT = "0.0%";
const NUM_FMT = "#,##0";
const NUM_DEC = "#,##0.0";

// ── Helpers ─────────────────────────────────────────────────────────

function applyBorder(ws: ExcelJS.Worksheet, row: number, maxCol: number) {
  for (let c = 1; c <= maxCol; c++) {
    ws.getCell(row, c).border = THIN_BORDER;
  }
}

function styleHeader(ws: ExcelJS.Worksheet, row: number, maxCol: number) {
  for (let c = 1; c <= maxCol; c++) {
    const cell = ws.getCell(row, c);
    cell.font = HEADER_FONT;
    cell.fill = HEADER_FILL;
    cell.alignment = { horizontal: "center", wrapText: true };
    cell.border = THIN_BORDER;
  }
}

function styleSection(
  ws: ExcelJS.Worksheet,
  row: number,
  maxCol: number,
  label: string,
) {
  ws.mergeCells(row, 1, row, maxCol);
  const cell = ws.getCell(row, 1);
  cell.value = label;
  cell.font = SECTION_FONT;
  cell.fill = SECTION_FILL;
  cell.alignment = { horizontal: "left" };
  for (let c = 1; c <= maxCol; c++) {
    const cl = ws.getCell(row, c);
    cl.border = THIN_BORDER;
    cl.fill = SECTION_FILL;
  }
}

function setRow(
  ws: ExcelJS.Worksheet,
  row: number,
  values: (string | number | null)[],
  fill?: ExcelJS.FillPattern,
  fmt?: string,
  bold?: boolean,
) {
  values.forEach((v, i) => {
    const cell = ws.getCell(row, i + 1);
    cell.value = v as ExcelJS.CellValue;
    cell.border = THIN_BORDER;
    if (fill) cell.fill = fill;
    if (fmt && i >= 1) cell.numFmt = fmt;
    if (bold) cell.font = TOTAL_FONT;
  });
}

function paramRow(
  ws: ExcelJS.Worksheet,
  row: number,
  label: string,
  value: string | number,
  unit = "",
  note = "",
  colCount = 4,
) {
  ws.getCell(row, 1).value = label;
  ws.getCell(row, 1).border = THIN_BORDER;
  const cell = ws.getCell(row, 2);
  cell.value = value;
  cell.border = THIN_BORDER;
  cell.fill = PARAM_FILL;
  cell.numFmt = typeof value === "number" && !Number.isInteger(value) ? NUM_DEC : NUM_FMT;
  ws.getCell(row, 3).value = unit;
  ws.getCell(row, 3).border = THIN_BORDER;
  ws.getCell(row, 4).value = note;
  ws.getCell(row, 4).border = THIN_BORDER;
  for (let c = 5; c <= colCount; c++) {
    ws.getCell(row, c).border = THIN_BORDER;
  }
}

function calcRow(
  ws: ExcelJS.Worksheet,
  row: number,
  label: string,
  formula: string | number,
  unit = "",
  note = "",
  fmt = NUM_FMT,
  colCount = 4,
) {
  ws.getCell(row, 1).value = label;
  ws.getCell(row, 1).border = THIN_BORDER;
  const cell = ws.getCell(row, 2);
  if (typeof formula === "number") {
    cell.value = formula;
  } else {
    cell.value = { formula, result: undefined };
  }
  cell.border = THIN_BORDER;
  cell.fill = CALC_FILL;
  cell.numFmt = fmt;
  ws.getCell(row, 3).value = unit;
  ws.getCell(row, 3).border = THIN_BORDER;
  ws.getCell(row, 4).value = note;
  ws.getCell(row, 4).border = THIN_BORDER;
  for (let c = 5; c <= colCount; c++) {
    ws.getCell(row, c).border = THIN_BORDER;
  }
}

function styleRow(
  ws: ExcelJS.Worksheet,
  row: number,
  maxCol: number,
  fill?: ExcelJS.FillPattern,
) {
  for (let c = 1; c <= maxCol; c++) {
    const cell = ws.getCell(row, c);
    cell.border = THIN_BORDER;
    if (fill) cell.fill = fill;
  }
}

function B(row: number): string {
  return `B${row}`;
}

// ══════════════════════════════════════════════════════════════════════
//  MAIN EXPORT
// ══════════════════════════════════════════════════════════════════════

export async function generateXlsx(
  state: ProjectState,
  infra: InfraRequirements,
  costs: CostBreakdown,
): Promise<void> {
  const wb = new ExcelJS.Workbook();

  // ════════════════════════════════════════════════════════════════════
  //  SHEET 1: PARAMETROS
  // ════════════════════════════════════════════════════════════════════
  const ws1 = wb.addWorksheet("1. Parametros", {
    properties: { tabColor: { argb: "FF1B2A4A" } },
  });
  const C = 4;
  ws1.getColumn(1).width = 40;
  ws1.getColumn(2).width = 18;
  ws1.getColumn(3).width = 12;
  ws1.getColumn(4).width = 55;

  let r = 1;
  styleSection(ws1, r, C, "PARAMETROS DEL CASO DE USO"); r++;
  setRow(ws1, r, ["Parametro", "Valor", "Unidad", "Descripcion"]);
  styleHeader(ws1, r, C); r++;

  // Project info
  styleSection(ws1, r, C, "Proyecto"); r++;
  paramRow(ws1, r, "Nombre del proyecto", state.general.projectName, "", "", C); r++;
  paramRow(ws1, r, "Cliente", state.general.client, "", "", C); r++;
  paramRow(ws1, r, "Ubicacion", state.general.location, "", "", C); r++;

  styleSection(ws1, r, C, "Camaras y Muestreo"); r++;
  const N_ROW = r; paramRow(ws1, r, "Numero de camaras (N)", state.cameras.total, "cams", "Total camaras en el despliegue", C); r++;
  const F_ROW = r; paramRow(ws1, r, "Frame interval (f)", state.pipeline.frameInterval, "s", "Segundos entre capturas. Menor=mas rapido, mas GPU", C); r++;
  const BF_ROW = r; paramRow(ws1, r, "Frame batch size (Bf)", state.pipeline.frameBatchSize, "frames", "Frames acumulados antes de llamar VLM", C); r++;
  const BS_ROW = r; paramRow(ws1, r, "Stories batch size (Bs)", state.pipeline.storiesBatchSize, "stories", "Stories acumuladas antes de llamar LLM", C); r++;
  paramRow(ws1, r, "Resolucion", state.cameras.resolution, "", "Resolucion de captura", C); r++;
  paramRow(ws1, r, "JPEG quality", state.cameras.jpegQuality, "%", "Calidad de compresion JPEG", C); r++;
  const BR_ROW = r; paramRow(ws1, r, "Bitrate RTSP", state.cameras.bitrateRtsp, "Mbps", "Bitrate promedio del stream por camara", C); r++;
  const HRS_ROW = r; paramRow(ws1, r, "Horas operacion/dia", state.general.operatingHours, "hrs", "Horas activas por dia", C); r++;
  const RET_ROW = r; paramRow(ws1, r, "Retencion evidencia", state.general.retentionYears, "anios", "Anios de almacenamiento de evidencia", C); r++;
  const REC_ROW = r; paramRow(ws1, r, "Retencion grabacion MediaMTX", state.evidence.recordingRetentionMin, "min", "Rolling buffer de video en MediaMTX", C); r++;
  const VW_ROW = r; paramRow(ws1, r, "Viewers simultaneos", state.evidence.concurrentViewers, "users", "Usuarios viendo video en vivo", C); r++;

  styleSection(ws1, r, C, "Eventos"); r++;
  const totalEvents = state.events.length;
  const avgFreq =
    totalEvents > 0
      ? state.events.reduce((s, e) => s + e.estimatedFrequency, 0) / totalEvents
      : 2;
  const EVT_ROW = r; paramRow(ws1, r, "Numero de eventos a detectar", totalEvents, "eventos", "Tipos de evento distintos", C); r++;
  const EPP_ROW = r; paramRow(ws1, r, "Events per prompt (max)", state.cameras.eventsPerPrompt, "evt/prompt", "Max eventos por llamada VLM/LLM", C); r++;
  const FREQ_ROW = r; paramRow(ws1, r, "Frecuencia promedio por evento", Math.round(avgFreq * 100) / 100, "evt/hr/cam", "Frecuencia estimada de cada evento por camara", C); r++;

  styleSection(ws1, r, C, "Modelos de IA"); r++;
  paramRow(ws1, r, "Modelo VLM", state.models.vlmModel, "", "Vision Language Model", C); r++;
  paramRow(ws1, r, "Modelo LLM", state.models.llmModel, "", "Large Language Model (puede ser el mismo)", C); r++;
  const IMG_TOK = r; paramRow(ws1, r, "VLM image tokens", state.models.vlmImageTokens, "tok", "Tokens por imagen en el VLM", C); r++;
  const VLM_OUT = r; paramRow(ws1, r, "VLM output tokens/call", 115, "tok", "Tokens de salida por llamada VLM", C); r++;
  const LLM_OUT = r; paramRow(ws1, r, "LLM output tokens/call", 60, "tok", "Tokens de salida por llamada LLM", C); r++;
  const VRAM_ROW = r; paramRow(ws1, r, "VLM VRAM requerida", state.models.vlmVram, "GB", "Memoria GPU necesaria para el modelo VLM", C); r++;
  const GPU_TOKS = r; paramRow(ws1, r, "GPU aggregate tok/s (batched)", state.models.vlmOutputTokS, "tok/s", "Throughput batched total del GPU (con vLLM)", C); r++;
  const VLM_LAT = r; paramRow(ws1, r, "VLM latencia por request", state.models.vlmLatency, "s", "Tiempo promedio por request VLM (prefill+decode)", C); r++;
  const LLM_LAT = r; paramRow(ws1, r, "LLM latencia por request", state.models.llmLatency, "s", "Tiempo promedio por request LLM", C); r++;

  styleSection(ws1, r, C, "Evidencia"); r++;
  const PRE_S = r; paramRow(ws1, r, "Pre-evento clip", state.evidence.preSeconds, "s", "Segundos antes del evento", C); r++;
  const POST_S = r; paramRow(ws1, r, "Post-evento clip", state.evidence.postSeconds, "s", "Segundos despues del evento", C); r++;
  const CLIP_MB = r; calcRow(ws1, r, "Tamano clip promedio", `(${B(PRE_S)}+${B(POST_S)})*${B(BR_ROW)}/8+0.05`, "MB", "=(pre+post)*bitrate/8 + 0.05 metadata", NUM_DEC, C); r++;
  const EVT_KB = r; paramRow(ws1, r, "Tamano evento PostgreSQL", 9.4, "KB", "Metadata por evento en DB", C); r++;

  // ════════════════════════════════════════════════════════════════════
  //  SHEET 2: CALCULOS
  // ════════════════════════════════════════════════════════════════════
  const ws2 = wb.addWorksheet("2. Calculos", {
    properties: { tabColor: { argb: "FF2E7D32" } },
  });
  ws2.getColumn(1).width = 45;
  ws2.getColumn(2).width = 20;
  ws2.getColumn(3).width = 12;
  ws2.getColumn(4).width = 55;

  const P = "'1. Parametros'!";
  r = 1;
  styleSection(ws2, r, C, "CALCULOS DE INFRAESTRUCTURA"); r++;
  setRow(ws2, r, ["Metrica", "Valor", "Unidad", "Formula"]);
  styleHeader(ws2, r, C); r++;

  // Prompt groups
  styleSection(ws2, r, C, "Prompt Groups"); r++;
  const PG_ROW = r; calcRow(ws2, r, "Prompt groups", `CEILING(${P}${B(EVT_ROW)}/${P}${B(EPP_ROW)},1)`, "groups", "=CEILING(eventos/events_per_prompt, 1)", NUM_FMT, C); r++;

  // Token calculations
  styleSection(ws2, r, C, "Consumo de Tokens"); r++;
  const VLM_CALLS = r; calcRow(ws2, r, "VLM calls/hora (total)", `(3600/${P}${B(F_ROW)})*${P}${B(N_ROW)}*B${PG_ROW}`, "calls/hr", "=(3600/f) * N * promptGroups", NUM_FMT, C); r++;
  const LLM_CALLS = r; calcRow(ws2, r, "LLM calls/hora (total)", `(3600/(${P}${B(F_ROW)}*${P}${B(BS_ROW)}))*${P}${B(N_ROW)}*B${PG_ROW}`, "calls/hr", "=(3600/(f*Bs)) * N * promptGroups", NUM_FMT, C); r++;
  const VLM_IN_TOK = r; calcRow(ws2, r, "VLM tokens input/call", `${P}${B(IMG_TOK)}+25`, "tok", "=imageTokens + 25 (prompt overhead)", NUM_FMT, C); r++;
  const VLM_TOK_HR = r; calcRow(ws2, r, "VLM tokens/hora", `B${VLM_CALLS}*(B${VLM_IN_TOK}+${P}${B(VLM_OUT)})`, "tok/hr", "=vlmCalls * (inputTok + outputTok)", NUM_FMT, C); r++;
  const LLM_IN_TOK = r; calcRow(ws2, r, "LLM tokens input/call", `${P}${B(BS_ROW)}*110+175`, "tok", "=Bs*110 + 175 (stories + schema)", NUM_FMT, C); r++;
  const LLM_TOK_HR = r; calcRow(ws2, r, "LLM tokens/hora", `B${LLM_CALLS}*(B${LLM_IN_TOK}+${P}${B(LLM_OUT)})`, "tok/hr", "=llmCalls * (inputTok + outputTok)", NUM_FMT, C); r++;
  const TOT_TOK = r; calcRow(ws2, r, "TOTAL tokens/hora", `B${VLM_TOK_HR}+B${LLM_TOK_HR}`, "tok/hr", "=VLM + LLM", NUM_FMT, C); r++;
  const TOT_TOK_MO = r; calcRow(ws2, r, "TOTAL tokens/mes", `B${TOT_TOK}*${P}${B(HRS_ROW)}*30`, "tok/mes", "=tokHr * hrsDay * 30", NUM_FMT, C); r++;

  // GPU
  styleSection(ws2, r, C, "GPU Sizing"); r++;
  const VLM_RPS = r; calcRow(ws2, r, "VLM output tok/s requeridos", `B${VLM_CALLS}*${P}${B(VLM_OUT)}/3600`, "tok/s", "=vlmCalls * vlmOutTok / 3600", NUM_DEC, C); r++;
  const LLM_RPS = r; calcRow(ws2, r, "LLM output tok/s requeridos", `B${LLM_CALLS}*${P}${B(LLM_OUT)}/3600`, "tok/s", "=llmCalls * llmOutTok / 3600", NUM_DEC, C); r++;
  const TOT_RPS = r; calcRow(ws2, r, "Total output tok/s requeridos", `B${VLM_RPS}+B${LLM_RPS}`, "tok/s", "=VLM + LLM", NUM_DEC, C); r++;
  const GPU_CNT = r; calcRow(ws2, r, "GPUs necesarias (H100 @ batched)", `CEILING(B${TOT_RPS}/${P}${B(GPU_TOKS)},1)`, "GPUs", "=CEILING(tokReq / gpuTokS, 1)", NUM_FMT, C); r++;
  calcRow(ws2, r, "GPU utilization", `B${TOT_RPS}/${P}${B(GPU_TOKS)}/B${GPU_CNT}`, "%", "=tokReq / (gpuTokS * gpuCount)", PCT_FMT, C); r++;

  // Compute
  styleSection(ws2, r, C, "Computo (CPU / RAM)"); r++;
  const ENG_CPU = r; calcRow(ws2, r, "Engine CPU", `MAX(2,CEILING(${P}${B(N_ROW)}/8,1))`, "cores", "=max(2, ceil(N/8))", NUM_FMT, C); r++;
  const ENG_RAM = r; calcRow(ws2, r, "Engine RAM", `${P}${B(N_ROW)}*14.5/1024+0.2`, "GB", "=N*14.5MB/1024 + 200MB overhead", NUM_DEC, C); r++;
  const BFF_CPU = r; calcRow(ws2, r, "BFF CPU", `MAX(1,CEILING(${P}${B(N_ROW)}/16,1))`, "cores", "=max(1, ceil(N/16))", NUM_FMT, C); r++;
  const BFF_RAM = r; calcRow(ws2, r, "BFF RAM", `(256+${P}${B(N_ROW)}*8)/1024`, "GB", "=(256 + N*8) MB", NUM_DEC, C); r++;
  const MTX_CPU = r; calcRow(ws2, r, "MediaMTX CPU", `MAX(1,CEILING(${P}${B(N_ROW)}/8,1))`, "cores", "=max(1, ceil(N/8))", NUM_FMT, C); r++;
  const MTX_RAM = r; calcRow(ws2, r, "MediaMTX RAM", `(${P}${B(N_ROW)}*16+128)/1024`, "GB", "=(N*16+128) MB", NUM_DEC, C); r++;
  const PG_CPU2 = r; calcRow(ws2, r, "PostgreSQL CPU", 4, "cores", "HA cluster fijo", NUM_FMT, C); r++;
  const PG_RAM2 = r; calcRow(ws2, r, "PostgreSQL RAM", 8, "GB", "HA cluster fijo", NUM_FMT, C); r++;
  calcRow(ws2, r, "NATS CPU", 3, "cores", "Cluster 3 nodos", NUM_FMT, C); r++;
  calcRow(ws2, r, "NATS RAM", 1.5, "GB", "Cluster 3 nodos", NUM_DEC, C); r++;
  calcRow(ws2, r, "Redis CPU", 2, "cores", "Cluster para registry distribuido", NUM_FMT, C); r++;
  calcRow(ws2, r, "Redis RAM", 4, "GB", "Cluster para registry distribuido", NUM_FMT, C); r++;
  const VLLM_CPU = r; calcRow(ws2, r, "vLLM server CPU", 2, "cores", "Python server overhead (inferencia en GPU)", NUM_FMT, C); r++;
  calcRow(ws2, r, "Monitoring (Prometheus+Grafana)", 4, "cores", "Observabilidad", NUM_FMT, C); r++;
  calcRow(ws2, r, "Monitoring RAM", 8, "GB", "", NUM_FMT, C); r++;
  const TOT_CPU = r; calcRow(ws2, r, "TOTAL CPU requerido", `B${ENG_CPU}+B${BFF_CPU}+B${MTX_CPU}+B${PG_CPU2}+3+2+B${VLLM_CPU}+4+1`, "cores", "=sum de todos los componentes + web + minIO", NUM_FMT, C); r++;
  const TOT_RAM = r; calcRow(ws2, r, "TOTAL RAM requerido", `B${ENG_RAM}+B${BFF_RAM}+B${MTX_RAM}+B${PG_RAM2}+1.5+4+8+2`, "GB", "=sum de todos los componentes", NUM_DEC, C); r++;

  // Storage
  styleSection(ws2, r, C, "Almacenamiento"); r++;
  const EVTH = r; calcRow(ws2, r, "Eventos totales/hora", `${P}${B(N_ROW)}*${P}${B(FREQ_ROW)}*${P}${B(EVT_ROW)}`, "evt/hr", "=N * freqPerEvt * numEventos", NUM_FMT, C); r++;
  const EVTY = r; calcRow(ws2, r, "Eventos totales/anio", `B${EVTH}*${P}${B(HRS_ROW)}*365`, "evt/yr", "=evtHr * hrsDay * 365", NUM_FMT, C); r++;
  const PG_STO = r; calcRow(ws2, r, "PostgreSQL storage (horizonte)", `B${EVTY}*${P}${B(RET_ROW)}*${P}${B(EVT_KB)}/1000000`, "GB", "=evtYear * retAnios * 9.4KB / 1e6", NUM_DEC, C); r++;
  const MINIO_STO = r; calcRow(ws2, r, "MinIO evidencia (horizonte)", `B${EVTY}*${P}${B(RET_ROW)}*${P}${B(CLIP_MB)}/1000`, "GB", "=evtYear * retAnios * clipSizeMB / 1000", NUM_DEC, C); r++;
  const MINIO_TB = r; calcRow(ws2, r, "MinIO evidencia (horizonte TB)", `B${MINIO_STO}/1000`, "TB", "=GB/1000", NUM_DEC, C); r++;
  const MTX_STO = r; calcRow(ws2, r, "MediaMTX rolling", `${P}${B(N_ROW)}*${P}${B(BR_ROW)}*${P}${B(REC_ROW)}*60/8/1000`, "GB", "=N * bitrate * retMin * 60 / 8 / 1000", NUM_DEC, C); r++;
  const TOT_STO = r; calcRow(ws2, r, "TOTAL storage", `B${PG_STO}+B${MINIO_STO}+B${MTX_STO}+20`, "GB", "=PG + MinIO + MediaMTX + 20GB OS", NUM_DEC, C); r++;

  // Network
  styleSection(ws2, r, C, "Red"); r++;
  const BW_IN = r; calcRow(ws2, r, "Bandwidth ingest", `${P}${B(N_ROW)}*${P}${B(BR_ROW)}`, "Mbps", "=N * bitrate (cameras->MediaMTX)", NUM_DEC, C); r++;
  const BW_ENG = r; calcRow(ws2, r, "Bandwidth engine reads", `${P}${B(N_ROW)}*${P}${B(BR_ROW)}`, "Mbps", "=N * bitrate (MediaMTX->Engine)", NUM_DEC, C); r++;
  const BW_VW = r; calcRow(ws2, r, "Bandwidth viewers", `${P}${B(VW_ROW)}*${P}${B(BR_ROW)}`, "Mbps", "=viewers * bitrate (sin transcodificacion)", NUM_DEC, C); r++;
  const TOT_BW = r; calcRow(ws2, r, "TOTAL bandwidth", `B${BW_IN}+B${BW_ENG}+B${BW_VW}`, "Mbps", "=ingest + engine + viewers", NUM_DEC, C); r++;

  // Latency
  styleSection(ws2, r, C, "Latencia"); r++;
  // vlmBatches = max(1, ceil(Bs/Bf)); latency = vlmBatches * (Bf*f + pg*Bf*vlmLat) + llmLat
  calcRow(ws2, r, "VLM batches para stories", `MAX(1,CEILING(${P}${B(BS_ROW)}/${P}${B(BF_ROW)},1))`, "batches", "=max(1, ceil(Bs/Bf))", NUM_FMT, C); r++;
  const VLM_BATCHES = r - 1;
  calcRow(ws2, r, "Latencia estimada", `B${VLM_BATCHES}*(${P}${B(BF_ROW)}*${P}${B(F_ROW)}+B${PG_ROW}*${P}${B(BF_ROW)}*${P}${B(VLM_LAT)})+${P}${B(LLM_LAT)}`, "s", "=vlmBatches*(Bf*f + pg*Bf*vlmLat) + llmLat", NUM_DEC, C); r++;

  // ════════════════════════════════════════════════════════════════════
  //  SHEET 3: HARDWARE
  // ════════════════════════════════════════════════════════════════════
  const ws3 = wb.addWorksheet("3. Hardware", {
    properties: { tabColor: { argb: "FFE65100" } },
  });
  const C3 = 7;
  const hw_col_widths = [40, 30, 10, 15, 15, 15, 40];
  hw_col_widths.forEach((w, i) => { ws3.getColumn(i + 1).width = w; });

  r = 1;
  styleSection(ws3, r, C3, "HARDWARE — CAPEX"); r++;
  setRow(ws3, r, ["Item", "Especificaciones", "Qty", "Precio Unit.", "Subtotal", "Watts", "Notas"]);
  styleHeader(ws3, r, C3); r++;

  // Build hardware items from state.hardware + state.extras + fixed items
  interface HwRow {
    name: string;
    spec: string;
    qty: number;
    price: number;
    watts: number;
    notes: string;
  }
  interface HwSection {
    section: string;
  }
  type HwEntry = HwRow | HwSection;

  const hwEntries: HwEntry[] = [];

  // GPU / Model Serving section
  hwEntries.push({ section: "GPU / Model Serving" });
  for (const hw of state.hardware) {
    hwEntries.push({
      name: hw.name,
      spec: `${hw.gpuName}, ${hw.ramGb}GB RAM, ${hw.storageGb}GB storage`,
      qty: hw.quantity,
      price: hw.priceUsd,
      watts: hw.tdpWatts,
      notes: "Model serving (VLM+LLM)",
    });
  }

  // Extra items grouped by category
  const extrasByCategory = new Map<string, typeof state.extras>();
  for (const ex of state.extras) {
    const cat = ex.category || "Otros";
    if (!extrasByCategory.has(cat)) extrasByCategory.set(cat, []);
    extrasByCategory.get(cat)!.push(ex);
  }
  for (const [cat, items] of Array.from(extrasByCategory.entries())) {
    hwEntries.push({ section: cat });
    for (const ex of items) {
      hwEntries.push({
        name: ex.name,
        spec: "",
        qty: ex.quantity,
        price: ex.priceUsd,
        watts: ex.watts,
        notes: "",
      });
    }
  }

  const hwStart = r;
  for (const entry of hwEntries) {
    if ("section" in entry) {
      styleSection(ws3, r, C3, entry.section);
      r++;
      continue;
    }
    ws3.getCell(r, 1).value = entry.name;
    ws3.getCell(r, 2).value = entry.spec;
    ws3.getCell(r, 3).value = entry.qty;
    ws3.getCell(r, 3).fill = PARAM_FILL;
    ws3.getCell(r, 4).value = entry.price;
    ws3.getCell(r, 4).numFmt = USD_FMT2;
    ws3.getCell(r, 4).fill = PARAM_FILL;
    ws3.getCell(r, 5).value = { formula: `C${r}*D${r}`, result: undefined };
    ws3.getCell(r, 5).numFmt = USD_FMT2;
    ws3.getCell(r, 5).fill = CALC_FILL;
    ws3.getCell(r, 6).value = entry.watts;
    ws3.getCell(r, 6).numFmt = NUM_FMT;
    ws3.getCell(r, 7).value = entry.notes;
    styleRow(ws3, r, C3);
    r++;
  }

  const hwEnd = r - 1;
  // Total row
  setRow(
    ws3,
    r,
    ["TOTAL HARDWARE", "", "", "", null, null, ""],
    TOTAL_FILL,
    USD_FMT2,
    true,
  );
  ws3.getCell(r, 5).value = { formula: `SUM(E${hwStart}:E${hwEnd})`, result: undefined };
  ws3.getCell(r, 5).numFmt = USD_FMT2;
  ws3.getCell(r, 6).value = { formula: `SUM(F${hwStart}:F${hwEnd})`, result: undefined };
  ws3.getCell(r, 6).numFmt = NUM_FMT;
  const HW_TOTAL_ROW = r;
  r++;

  // ════════════════════════════════════════════════════════════════════
  //  SHEET 4: SOFTWARE & LICENCIAS
  // ════════════════════════════════════════════════════════════════════
  const ws4 = wb.addWorksheet("4. Software", {
    properties: { tabColor: { argb: "FF6A1B9A" } },
  });
  const C4 = 5;
  ws4.getColumn(1).width = 45;
  ws4.getColumn(2).width = 18;
  ws4.getColumn(3).width = 18;
  ws4.getColumn(4).width = 18;
  ws4.getColumn(5).width = 40;

  r = 1;
  styleSection(ws4, r, C4, "LICENCIAMIENTO Y SOFTWARE"); r++;
  setRow(ws4, r, ["Item", "Costo/anio", "Costo 3 anios", "Tipo", "Notas"]);
  styleHeader(ws4, r, C4); r++;

  const swItems: { name: string; cost: number; tipo: string; notes: string }[] = [
    { name: "Red Hat OpenShift Container Platform (~350 cores)", cost: 65000, tipo: "Subscription", notes: "Orquestacion de contenedores" },
    { name: "Red Hat OpenShift AI", cost: 25000, tipo: "Add-on", notes: "GPU management, model serving (KServe)" },
    { name: "RHEL AI (nodos GPU)", cost: 5000, tipo: "Subscription", notes: "OS para nodos con GPU" },
    { name: "PostgreSQL Enterprise (Crunchy/EDB)", cost: 15000, tipo: "Subscription", notes: "HA, backups, monitoring" },
    { name: "Harbor Registry (open source)", cost: 0, tipo: "Open source", notes: "Registry de imagenes Docker" },
    { name: "Prometheus + Grafana (open source)", cost: 0, tipo: "Open source", notes: "Monitoring y dashboards" },
    { name: "NATS (open source)", cost: 0, tipo: "Open source", notes: "Message broker" },
    { name: "Redis (open source)", cost: 0, tipo: "Open source", notes: "Distributed registry" },
    { name: "Cert-Manager (open source)", cost: 0, tipo: "Open source", notes: "TLS certificates" },
    { name: "Velero (open source)", cost: 0, tipo: "Open source", notes: "K8s backup" },
  ];

  const swStart = r;
  for (const sw of swItems) {
    ws4.getCell(r, 1).value = sw.name;
    ws4.getCell(r, 2).value = sw.cost;
    ws4.getCell(r, 2).numFmt = USD_FMT2;
    ws4.getCell(r, 2).fill = PARAM_FILL;
    ws4.getCell(r, 3).value = { formula: `B${r}*3`, result: undefined };
    ws4.getCell(r, 3).numFmt = USD_FMT2;
    ws4.getCell(r, 3).fill = CALC_FILL;
    ws4.getCell(r, 4).value = sw.tipo;
    ws4.getCell(r, 5).value = sw.notes;
    styleRow(ws4, r, C4);
    r++;
  }
  const swEnd = r - 1;

  setRow(ws4, r, ["TOTAL LICENCIAS/ANIO", null, null, "", ""], TOTAL_FILL, USD_FMT2, true);
  ws4.getCell(r, 2).value = { formula: `SUM(B${swStart}:B${swEnd})`, result: undefined };
  ws4.getCell(r, 2).numFmt = USD_FMT2;
  ws4.getCell(r, 3).value = { formula: `SUM(C${swStart}:C${swEnd})`, result: undefined };
  ws4.getCell(r, 3).numFmt = USD_FMT2;
  const SW_TOTAL_ROW = r;
  r++;

  // ════════════════════════════════════════════════════════════════════
  //  SHEET 5: INGENIERIA
  // ════════════════════════════════════════════════════════════════════
  const ws5 = wb.addWorksheet("5. Ingenieria", {
    properties: { tabColor: { argb: "FF00695C" } },
  });
  const C5 = 5;
  ws5.getColumn(1).width = 50;
  ws5.getColumn(2).width = 12;
  ws5.getColumn(3).width = 15;
  ws5.getColumn(4).width = 18;
  ws5.getColumn(5).width = 45;

  r = 1;
  styleSection(ws5, r, C5, "INGENIERIA Y DESARROLLO"); r++;
  setRow(ws5, r, ["Fase", "Horas", "Tarifa (USD/hr)", "Subtotal", "Descripcion"]);
  styleHeader(ws5, r, C5); r++;

  const engItems: { name: string; hrs: number; rate: number; desc: string }[] = [
    { name: "Desarrollo: Camera Sharding Service", hrs: 160, rate: 200, desc: "Coordinador para distribuir camaras entre engines" },
    { name: "Desarrollo: Distributed Registry (Redis)", hrs: 120, rate: 200, desc: "Reemplazar singleton por Redis" },
    { name: "Desarrollo: Health Check Service", hrs: 120, rate: 200, desc: "Heartbeat y deteccion de desconexion" },
    { name: "Desarrollo: Notification Service", hrs: 160, rate: 200, desc: "Email, webhook, Slack, SMS" },
    { name: "Desarrollo: Multi-sitio y zonas", hrs: 200, rate: 200, desc: "Sites, zones, RBAC por sitio" },
    { name: "Desarrollo: Audit Logging", hrs: 80, rate: 200, desc: "Tabla de auditoria inmutable" },
    { name: "Desarrollo: Evidence Lifecycle Manager", hrs: 80, rate: 200, desc: "Cleanup y archivado automatico" },
    { name: "Desarrollo: Rate Limiting", hrs: 40, rate: 200, desc: "Middleware Redis-backed" },
    { name: "Desarrollo: Webhook Dispatcher", hrs: 80, rate: 200, desc: "Integracion con sistemas externos" },
    { name: "Desarrollo: DB Partitioning", hrs: 60, rate: 200, desc: "Particionamiento de events table" },
    { name: "Desarrollo: API Gateway integration", hrs: 60, rate: 200, desc: "Kong o similar" },
    { name: "Arquitectura e integracion OpenShift", hrs: 200, rate: 250, desc: "Diseno de la plataforma completa" },
    { name: "Deployment y configuracion", hrs: 200, rate: 200, desc: "Instalacion en infraestructura" },
    { name: "Integracion de 1000 camaras", hrs: 400, rate: 150, desc: "Configuracion de cada camara" },
    { name: "Testing, QA, pen-test", hrs: 200, rate: 200, desc: "Pruebas funcionales y de seguridad" },
    { name: "Capacitacion operadores", hrs: 80, rate: 150, desc: "Training del equipo del cliente" },
  ];

  const engStart = r;
  for (const eng of engItems) {
    ws5.getCell(r, 1).value = eng.name;
    ws5.getCell(r, 2).value = eng.hrs;
    ws5.getCell(r, 2).fill = PARAM_FILL;
    ws5.getCell(r, 2).numFmt = NUM_FMT;
    ws5.getCell(r, 3).value = eng.rate;
    ws5.getCell(r, 3).fill = PARAM_FILL;
    ws5.getCell(r, 3).numFmt = USD_FMT2;
    ws5.getCell(r, 4).value = { formula: `B${r}*C${r}`, result: undefined };
    ws5.getCell(r, 4).numFmt = USD_FMT2;
    ws5.getCell(r, 4).fill = CALC_FILL;
    ws5.getCell(r, 5).value = eng.desc;
    styleRow(ws5, r, C5);
    r++;
  }
  const engEnd = r - 1;

  setRow(ws5, r, ["TOTAL INGENIERIA", null, "", null, ""], TOTAL_FILL, undefined, true);
  ws5.getCell(r, 2).value = { formula: `SUM(B${engStart}:B${engEnd})`, result: undefined };
  ws5.getCell(r, 2).numFmt = NUM_FMT;
  ws5.getCell(r, 4).value = { formula: `SUM(D${engStart}:D${engEnd})`, result: undefined };
  ws5.getCell(r, 4).numFmt = USD_FMT2;
  const ENG_TOTAL_ROW = r;
  r++;

  // ════════════════════════════════════════════════════════════════════
  //  SHEET 6: OPEX
  // ════════════════════════════════════════════════════════════════════
  const ws6 = wb.addWorksheet("6. OPEX", {
    properties: { tabColor: { argb: "FFEF6C00" } },
  });
  const C6 = 4;
  ws6.getColumn(1).width = 45;
  ws6.getColumn(2).width = 18;
  ws6.getColumn(3).width = 12;
  ws6.getColumn(4).width = 55;

  r = 1;
  styleSection(ws6, r, C6, "COSTOS OPERATIVOS (OPEX ANUAL)"); r++;
  setRow(ws6, r, ["Item", "Costo/anio", "Unidad", "Formula"]);
  styleHeader(ws6, r, C6); r++;

  // Energy
  styleSection(ws6, r, C6, "Energia"); r++;
  const ELEC_COST = r; paramRow(ws6, r, "Costo electricidad", state.opex.electricityCostKwh, "USD/kWh", "Tarifa local", C6); r++;
  const PUE_ROW2 = r; paramRow(ws6, r, "PUE", state.opex.pue, "", "Power Usage Effectiveness (1.0=perfecto, 1.4=tipico)", C6); r++;
  const WATTS = r; calcRow(ws6, r, "Consumo total hardware", `'3. Hardware'!F${HW_TOTAL_ROW}`, "W", "=suma watts de hardware", NUM_FMT, C6); r++;
  const WATTS_PUE = r; calcRow(ws6, r, "Consumo con PUE", `B${WATTS}*B${PUE_ROW2}`, "W", "=watts * PUE", NUM_FMT, C6); r++;
  const KWH = r; calcRow(ws6, r, "kWh/anio", `B${WATTS_PUE}/1000*24*365`, "kWh", "=W/1000 * 24h * 365d", NUM_FMT, C6); r++;
  const ENERGY = r; calcRow(ws6, r, "Costo energia/anio", `B${KWH}*B${ELEC_COST}`, "USD/yr", "=kWh * $/kWh", USD_FMT2, C6); r++;

  styleSection(ws6, r, C6, "Otros OPEX"); r++;
  const LIC_OPEX = r;
  paramRow(ws6, r, "Licencias software/anio", 0, "USD/yr", "=total de sheet Software", C6);
  // Override value cell with formula referencing Sheet 4
  ws6.getCell(r, 2).value = { formula: `'4. Software'!B${SW_TOTAL_ROW}`, result: undefined };
  ws6.getCell(r, 2).numFmt = USD_FMT2;
  r++;

  const STO_EXP = r; paramRow(ws6, r, "Expansion storage/anio", 25000, "USD/yr", "~120TB adicionales de discos/anio", C6);
  ws6.getCell(r, 2).numFmt = USD_FMT2; r++;

  const SRE = r; paramRow(ws6, r, "Operador/SRE (1 FTE)", 80000, "USD/yr", "Administracion y operacion", C6);
  ws6.getCell(r, 2).numFmt = USD_FMT2; r++;

  const HW_SUP = r; paramRow(ws6, r, "Soporte hardware post-garantia", 20000, "USD/yr", "Mantenimiento preventivo", C6);
  ws6.getCell(r, 2).numFmt = USD_FMT2; r++;

  r++; // blank row
  setRow(ws6, r, ["TOTAL OPEX/ANIO", null, "USD/yr", ""], TOTAL_FILL, USD_FMT2, true);
  ws6.getCell(r, 2).value = { formula: `B${ENERGY}+B${LIC_OPEX}+B${STO_EXP}+B${SRE}+B${HW_SUP}`, result: undefined };
  ws6.getCell(r, 2).numFmt = USD_FMT2;
  const OPEX_TOTAL = r;
  r++;

  const OPEX_MO = r; calcRow(ws6, r, "OPEX/mes", `B${OPEX_TOTAL}/12`, "USD/mo", "=anual/12", USD_FMT2, C6); r++;

  // ════════════════════════════════════════════════════════════════════
  //  SHEET 7: TCO RESUMEN
  // ════════════════════════════════════════════════════════════════════
  const ws7 = wb.addWorksheet("7. TCO Resumen", {
    properties: { tabColor: { argb: "FFC62828" } },
  });
  const C7 = 4;
  ws7.getColumn(1).width = 40;
  ws7.getColumn(2).width = 22;
  ws7.getColumn(3).width = 22;
  ws7.getColumn(4).width = 22;

  r = 1;
  styleSection(ws7, r, C7, "RESUMEN — TCO (Total Cost of Ownership)"); r++;

  styleSection(ws7, r, C7, "CAPEX"); r++;
  setRow(ws7, r, ["Concepto", "Monto", "", ""]);
  styleHeader(ws7, r, C7); r++;

  ws7.getCell(r, 1).value = "Hardware";
  ws7.getCell(r, 2).value = { formula: `'3. Hardware'!E${HW_TOTAL_ROW}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  styleRow(ws7, r, C7);
  const CPX_HW = r; r++;

  ws7.getCell(r, 1).value = "Licencias (anio 1)";
  ws7.getCell(r, 2).value = { formula: `'4. Software'!B${SW_TOTAL_ROW}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  styleRow(ws7, r, C7);
  const CPX_SW = r; r++;

  ws7.getCell(r, 1).value = "Ingenieria y desarrollo";
  ws7.getCell(r, 2).value = { formula: `'5. Ingenieria'!D${ENG_TOTAL_ROW}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  styleRow(ws7, r, C7);
  const CPX_ENG = r; r++;

  setRow(ws7, r, ["TOTAL CAPEX", null, "", ""], TOTAL_FILL, USD_FMT2, true);
  ws7.getCell(r, 2).value = { formula: `B${CPX_HW}+B${CPX_SW}+B${CPX_ENG}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  const CAPEX_ROW = r;
  r += 2;

  // TCO
  styleSection(ws7, r, C7, "TCO"); r++;
  setRow(ws7, r, ["Horizonte", "CAPEX", "OPEX acumulado", "TCO"]);
  styleHeader(ws7, r, C7); r++;

  let TCO3_ROW = r; // will be overwritten for year 3
  for (const years of [1, 3, 5]) {
    ws7.getCell(r, 1).value = `${years} anio${years > 1 ? "s" : ""}`;
    ws7.getCell(r, 2).value = { formula: `B${CAPEX_ROW}`, result: undefined };
    ws7.getCell(r, 2).numFmt = USD_FMT2;
    ws7.getCell(r, 3).value = { formula: `'6. OPEX'!B${OPEX_TOTAL}*${years}`, result: undefined };
    ws7.getCell(r, 3).numFmt = USD_FMT2;
    ws7.getCell(r, 4).value = { formula: `B${r}+C${r}`, result: undefined };
    ws7.getCell(r, 4).numFmt = USD_FMT2;
    const fill = years === 3 ? TOTAL_FILL : undefined;
    styleRow(ws7, r, C7, fill);
    if (years === 3) {
      for (let c = 1; c <= C7; c++) {
        ws7.getCell(r, c).font = TOTAL_FONT;
      }
      TCO3_ROW = r;
    }
    r++;
  }

  r++; // blank row
  styleSection(ws7, r, C7, "METRICAS"); r++;
  setRow(ws7, r, ["Metrica", "Valor", "", ""]);
  styleHeader(ws7, r, C7); r++;

  ws7.getCell(r, 1).value = "Costo/camara/mes (3y)";
  ws7.getCell(r, 2).value = { formula: `D${TCO3_ROW}/36/${P}${B(N_ROW)}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT_DEC;
  styleRow(ws7, r, C7, CALC_FILL); r++;

  ws7.getCell(r, 1).value = "Costo/evento detectado (3y)";
  ws7.getCell(r, 2).value = { formula: `D${TCO3_ROW}/('2. Calculos'!B${EVTY}*3)`, result: undefined };
  ws7.getCell(r, 2).numFmt = "$#,##0.000";
  styleRow(ws7, r, C7, CALC_FILL); r++;

  ws7.getCell(r, 1).value = "OPEX mensual";
  ws7.getCell(r, 2).value = { formula: `'6. OPEX'!B${OPEX_MO}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  styleRow(ws7, r, C7, CALC_FILL); r++;

  // ── COST PER EVENT TYPE ──
  r++;
  styleSection(ws7, r, C7, "COSTO MENSUAL POR TIPO DE EVENTO (vigilancia completa)"); r++;
  setRow(ws7, r, ["Concepto", "Valor", "Unidad", "Formula"]);
  styleHeader(ws7, r, C7); r++;

  // Monthly cost base
  const MONTHLY_TOTAL = r;
  ws7.getCell(r, 1).value = "Costo mensual total (TCO 3y / 36)";
  ws7.getCell(r, 2).value = { formula: `D${TCO3_ROW}/36`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  ws7.getCell(r, 4).value = "=TCO_3y / 36 meses";
  styleRow(ws7, r, C7, CALC_FILL); r++;

  const PROC_MONTHLY = r;
  ws7.getCell(r, 1).value = "Costo procesamiento mensual (GPU+compute+infra)";
  ws7.getCell(r, 2).value = { formula: `B${MONTHLY_TOTAL}*0.85`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  ws7.getCell(r, 4).value = "~85% del costo total es procesamiento (GPU, compute, licencias, energia)";
  styleRow(ws7, r, C7, CALC_FILL); r++;

  const EVID_MONTHLY = r;
  ws7.getCell(r, 1).value = "Costo evidencia mensual (storage clips+DB)";
  ws7.getCell(r, 2).value = { formula: `B${MONTHLY_TOTAL}*0.15`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  ws7.getCell(r, 4).value = "~15% del costo total es almacenamiento de evidencia";
  styleRow(ws7, r, C7, CALC_FILL); r++;

  r++; // blank
  const EVT_PG = r;
  ws7.getCell(r, 1).value = "Prompt groups";
  ws7.getCell(r, 2).value = { formula: `'2. Calculos'!B${PG_ROW}`, result: undefined };
  ws7.getCell(r, 2).numFmt = NUM_FMT;
  ws7.getCell(r, 3).value = "groups";
  ws7.getCell(r, 4).value = "=ceil(total_eventos / eventos_por_prompt)";
  styleRow(ws7, r, C7); r++;

  const EVT_PER_GRP = r;
  ws7.getCell(r, 1).value = "Eventos por prompt group";
  ws7.getCell(r, 2).value = { formula: `${P}${B(EPP_ROW)}`, result: undefined };
  ws7.getCell(r, 2).numFmt = NUM_FMT;
  ws7.getCell(r, 3).value = "evt/group";
  styleRow(ws7, r, C7); r++;

  const EVT_TOTAL = r;
  ws7.getCell(r, 1).value = "Total tipos de evento";
  ws7.getCell(r, 2).value = { formula: `${P}${B(EVT_ROW)}`, result: undefined };
  ws7.getCell(r, 2).numFmt = NUM_FMT;
  ws7.getCell(r, 3).value = "eventos";
  styleRow(ws7, r, C7); r++;

  r++; // blank
  styleSection(ws7, r, C7, "Desglose por tipo de evento"); r++;

  const COST_PER_GRP = r;
  ws7.getCell(r, 1).value = "(a) Costo procesamiento por prompt group /mes";
  ws7.getCell(r, 2).value = { formula: `B${PROC_MONTHLY}/B${EVT_PG}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  ws7.getCell(r, 4).value = "=costo_procesamiento / num_prompt_groups";
  styleRow(ws7, r, C7, CALC_FILL); r++;

  const PROC_PER_EVT = r;
  ws7.getCell(r, 1).value = "(b) Share procesamiento por evento /mes";
  ws7.getCell(r, 2).value = { formula: `B${COST_PER_GRP}/MIN(B${EVT_PER_GRP},B${EVT_TOTAL})`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  ws7.getCell(r, 4).value = "=costo_por_group / eventos_en_el_grupo (1/12 del grupo)";
  styleRow(ws7, r, C7, CALC_FILL); r++;

  const DET_PER_EVT = r;
  ws7.getCell(r, 1).value = "(c) Detecciones mensuales por tipo de evento";
  ws7.getCell(r, 2).value = { formula: `${P}${B(FREQ_ROW)}*${P}${B(N_ROW)}*${P}${B(HRS_ROW)}*30`, result: undefined };
  ws7.getCell(r, 2).numFmt = NUM_FMT;
  ws7.getCell(r, 3).value = "detecciones/mes";
  ws7.getCell(r, 4).value = "=freq_evt_hr x N_camaras x hrs_dia x 30 dias";
  styleRow(ws7, r, C7, CALC_FILL); r++;

  const EVID_PER_EVT = r;
  ws7.getCell(r, 1).value = "(d) Costo evidencia por tipo de evento /mes";
  ws7.getCell(r, 2).value = { formula: `B${EVID_MONTHLY}/B${EVT_TOTAL}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  ws7.getCell(r, 4).value = "=costo_evidencia_total / num_eventos (proporcional a detecciones)";
  styleRow(ws7, r, C7, CALC_FILL); r++;

  // Total cost per event type per month
  r++; // blank
  const EVT_COST_TOTAL = r;
  ws7.getCell(r, 1).value = "COSTO TOTAL POR TIPO DE EVENTO /MES";
  ws7.getCell(r, 2).value = { formula: `B${PROC_PER_EVT}+B${EVID_PER_EVT}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  ws7.getCell(r, 4).value = "=share_procesamiento + share_evidencia";
  styleRow(ws7, r, C7, TOTAL_FILL);
  for (let c = 1; c <= C7; c++) {
    ws7.getCell(r, c).font = TOTAL_FONT;
  }
  r++;

  // Breakdown labels
  ws7.getCell(r, 1).value = "  Incluye:";
  ws7.getCell(r, 2).value = "";
  styleRow(ws7, r, C7); r++;

  ws7.getCell(r, 1).value = "  - Procesamiento (1/{evt_per_group} del grupo de prompt)";
  ws7.getCell(r, 2).value = { formula: `B${PROC_PER_EVT}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  styleRow(ws7, r, C7); r++;

  ws7.getCell(r, 1).value = "  - Evidencia (clips + DB de todas las detecciones)";
  ws7.getCell(r, 2).value = { formula: `B${EVID_PER_EVT}`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 3).value = "USD/mes";
  styleRow(ws7, r, C7); r++;

  ws7.getCell(r, 1).value = "  - Detecciones mensuales de este evento";
  ws7.getCell(r, 2).value = { formula: `B${DET_PER_EVT}`, result: undefined };
  ws7.getCell(r, 2).numFmt = NUM_FMT;
  ws7.getCell(r, 3).value = "detecciones";
  styleRow(ws7, r, C7); r++;

  ws7.getCell(r, 1).value = "  - Costo por deteccion individual";
  ws7.getCell(r, 2).value = { formula: `IF(B${DET_PER_EVT}>0,B${EVID_PER_EVT}/B${DET_PER_EVT},0)`, result: undefined };
  ws7.getCell(r, 2).numFmt = "$#,##0.0000";
  ws7.getCell(r, 3).value = "USD/deteccion";
  ws7.getCell(r, 4).value = "=costo_evidencia_evento / detecciones (solo storage, no procesamiento)";
  styleRow(ws7, r, C7); r++;

  r++; // blank

  // Cloud comparison
  r++; // extra blank
  styleSection(ws7, r, C7, "COMPARATIVA vs CLOUD API"); r++;
  setRow(ws7, r, ["Proveedor", "Input $/MTok", "Output $/MTok", "Costo/mes"]);
  styleHeader(ws7, r, C7); r++;

  for (const cp of state.cloudPricing) {
    ws7.getCell(r, 1).value = cp.name;
    ws7.getCell(r, 2).value = cp.inputPerMTok;
    ws7.getCell(r, 2).numFmt = USD_FMT_DEC;
    ws7.getCell(r, 2).fill = PARAM_FILL;
    ws7.getCell(r, 3).value = cp.outputPerMTok;
    ws7.getCell(r, 3).numFmt = USD_FMT_DEC;
    ws7.getCell(r, 3).fill = PARAM_FILL;
    // Monthly cost formula: split input vs output tokens for VLM and LLM
    const formula =
      `('2. Calculos'!B${VLM_TOK_HR}-'2. Calculos'!B${VLM_CALLS}*${P}${B(VLM_OUT)})*${P}${B(HRS_ROW)}*30/1000000*B${r}` +
      `+'2. Calculos'!B${VLM_CALLS}*${P}${B(VLM_OUT)}*${P}${B(HRS_ROW)}*30/1000000*C${r}` +
      `+('2. Calculos'!B${LLM_TOK_HR}-'2. Calculos'!B${LLM_CALLS}*${P}${B(LLM_OUT)})*${P}${B(HRS_ROW)}*30/1000000*B${r}` +
      `+'2. Calculos'!B${LLM_CALLS}*${P}${B(LLM_OUT)}*${P}${B(HRS_ROW)}*30/1000000*C${r}`;
    ws7.getCell(r, 4).value = { formula, result: undefined };
    ws7.getCell(r, 4).numFmt = USD_FMT2;
    ws7.getCell(r, 4).fill = CALC_FILL;
    styleRow(ws7, r, C7);
    r++;
  }

  r++; // blank
  ws7.getCell(r, 1).value = "Self-hosted mensual (OPEX + CAPEX/36)";
  ws7.getCell(r, 2).value = { formula: `'6. OPEX'!B${OPEX_MO}+B${CAPEX_ROW}/36`, result: undefined };
  ws7.getCell(r, 2).numFmt = USD_FMT2;
  ws7.getCell(r, 2).fill = CALC_FILL;
  ws7.getCell(r, 2).font = TOTAL_FONT;
  styleRow(ws7, r, C7, TOTAL_FILL);

  // ── Generate & download ───────────────────────────────────────────
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const date = new Date().toISOString().slice(0, 10);
  const safeName = (state.general.projectName || "Sizing").replace(/[^a-zA-Z0-9_-]/g, "_");
  saveAs(blob, `Alquimia_Vision_Sizing_${safeName}_${date}.xlsx`);
}
