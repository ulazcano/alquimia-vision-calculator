#!/usr/bin/env python3
"""Generate the Argos 1000-camera sizing & cost XLSX workbook."""

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, numbers
from openpyxl.utils import get_column_letter

wb = openpyxl.Workbook()

# ── Styles ────────────────────────────────────────────────────────────
HEADER_FONT = Font(name="Calibri", bold=True, color="FFFFFF", size=11)
HEADER_FILL = PatternFill(start_color="1B2A4A", end_color="1B2A4A", fill_type="solid")
SECTION_FONT = Font(name="Calibri", bold=True, color="1B2A4A", size=12)
SECTION_FILL = PatternFill(start_color="E8EDF5", end_color="E8EDF5", fill_type="solid")
PARAM_FILL = PatternFill(start_color="FFF9E6", end_color="FFF9E6", fill_type="solid")  # yellow input
CALC_FILL = PatternFill(start_color="E8F5E9", end_color="E8F5E9", fill_type="solid")  # green calc
TOTAL_FONT = Font(name="Calibri", bold=True, size=11)
TOTAL_FILL = PatternFill(start_color="D6E4F0", end_color="D6E4F0", fill_type="solid")
WARN_FILL = PatternFill(start_color="FFF3E0", end_color="FFF3E0", fill_type="solid")
THIN_BORDER = Border(
    left=Side(style="thin"), right=Side(style="thin"),
    top=Side(style="thin"), bottom=Side(style="thin"),
)
USD_FMT = '#,##0'
USD_FMT2 = '$#,##0'
USD_FMT_DEC = '$#,##0.00'
PCT_FMT = '0.0%'
NUM_FMT = '#,##0'
NUM_DEC = '#,##0.0'


def style_header(ws, row, max_col):
    for c in range(1, max_col + 1):
        cell = ws.cell(row=row, column=c)
        cell.font = HEADER_FONT
        cell.fill = HEADER_FILL
        cell.alignment = Alignment(horizontal="center", wrap_text=True)
        cell.border = THIN_BORDER


def style_section(ws, row, max_col, label):
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=max_col)
    cell = ws.cell(row=row, column=1, value=label)
    cell.font = SECTION_FONT
    cell.fill = SECTION_FILL
    cell.alignment = Alignment(horizontal="left")
    for c in range(1, max_col + 1):
        ws.cell(row=row, column=c).border = THIN_BORDER
        ws.cell(row=row, column=c).fill = SECTION_FILL


def style_row(ws, row, max_col, fill=None):
    for c in range(1, max_col + 1):
        cell = ws.cell(row=row, column=c)
        cell.border = THIN_BORDER
        if fill:
            cell.fill = fill


def set_row(ws, row, values, fill=None, fmt=None, bold=False):
    for i, v in enumerate(values, 1):
        cell = ws.cell(row=row, column=i, value=v)
        cell.border = THIN_BORDER
        if fill:
            cell.fill = fill
        if fmt and i >= 2:
            cell.number_format = fmt
        if bold:
            cell.font = TOTAL_FONT


def param_row(ws, row, label, value, unit="", note="", col_count=6):
    ws.cell(row=row, column=1, value=label).border = THIN_BORDER
    cell = ws.cell(row=row, column=2, value=value)
    cell.border = THIN_BORDER
    cell.fill = PARAM_FILL
    cell.number_format = NUM_DEC if isinstance(value, float) else NUM_FMT
    ws.cell(row=row, column=3, value=unit).border = THIN_BORDER
    ws.cell(row=row, column=4, value=note).border = THIN_BORDER
    for c in range(5, col_count + 1):
        ws.cell(row=row, column=c).border = THIN_BORDER


def calc_row(ws, row, label, formula, unit="", note="", fmt=NUM_FMT, col_count=6):
    ws.cell(row=row, column=1, value=label).border = THIN_BORDER
    cell = ws.cell(row=row, column=2, value=formula)
    cell.border = THIN_BORDER
    cell.fill = CALC_FILL
    cell.number_format = fmt
    ws.cell(row=row, column=3, value=unit).border = THIN_BORDER
    ws.cell(row=row, column=4, value=note).border = THIN_BORDER
    for c in range(5, col_count + 1):
        ws.cell(row=row, column=c).border = THIN_BORDER


# ══════════════════════════════════════════════════════════════════════
#  SHEET 1: PARAMETERS
# ══════════════════════════════════════════════════════════════════════
ws1 = wb.active
ws1.title = "1. Parametros"
ws1.sheet_properties.tabColor = "1B2A4A"
C = 4  # columns

ws1.column_dimensions["A"].width = 40
ws1.column_dimensions["B"].width = 18
ws1.column_dimensions["C"].width = 12
ws1.column_dimensions["D"].width = 55

r = 1
style_section(ws1, r, C, "PARAMETROS DEL CASO DE USO"); r += 1
set_row(ws1, r, ["Parametro", "Valor", "Unidad", "Descripcion"]); style_header(ws1, r, C); r += 1

# Project info
style_section(ws1, r, C, "Proyecto"); r += 1
param_row(ws1, r, "Nombre del proyecto", "Video Vigilancia 1000 cams", col_count=C); r += 1
param_row(ws1, r, "Cliente", "Banco Agrario", col_count=C); r += 1
param_row(ws1, r, "Ubicacion", "Colombia", col_count=C); r += 1

style_section(ws1, r, C, "Camaras y Muestreo"); r += 1
P_START = r  # mark start for references
param_row(ws1, r, "Numero de camaras (N)", 1000, "cams", "Total camaras en el despliegue", C); N_ROW = r; r += 1
param_row(ws1, r, "Frame interval (f)", 5.0, "s", "Segundos entre capturas. Menor=mas rapido, mas GPU", C); F_ROW = r; r += 1
param_row(ws1, r, "Frame batch size (Bf)", 5, "frames", "Frames acumulados antes de llamar VLM", C); BF_ROW = r; r += 1
param_row(ws1, r, "Stories batch size (Bs)", 3, "stories", "Stories acumuladas antes de llamar LLM", C); BS_ROW = r; r += 1
param_row(ws1, r, "Resolucion", "1280x720", "", "Resolucion de captura", C); r += 1
param_row(ws1, r, "JPEG quality", 85, "%", "Calidad de compresion JPEG", C); r += 1
param_row(ws1, r, "Bitrate RTSP", 2.5, "Mbps", "Bitrate promedio del stream por camara", C); BR_ROW = r; r += 1
param_row(ws1, r, "Horas operacion/dia", 24, "hrs", "Horas activas por dia", C); HRS_ROW = r; r += 1
param_row(ws1, r, "Retencion evidencia", 3, "anios", "Anios de almacenamiento de evidencia", C); RET_ROW = r; r += 1
param_row(ws1, r, "Retencion grabacion MediaMTX", 30, "min", "Rolling buffer de video en MediaMTX", C); REC_ROW = r; r += 1
param_row(ws1, r, "Viewers simultaneos", 50, "users", "Usuarios viendo video en vivo", C); VW_ROW = r; r += 1

style_section(ws1, r, C, "Eventos"); r += 1
param_row(ws1, r, "Numero de eventos a detectar", 5, "eventos", "Tipos de evento distintos", C); EVT_ROW = r; r += 1
param_row(ws1, r, "Events per prompt (max)", 12, "evt/prompt", "Max eventos por llamada VLM/LLM", C); EPP_ROW = r; r += 1
param_row(ws1, r, "Frecuencia promedio por evento", 2, "evt/hr/cam", "Frecuencia estimada de cada evento por camara", C); FREQ_ROW = r; r += 1

style_section(ws1, r, C, "Modelos de IA"); r += 1
param_row(ws1, r, "Modelo VLM", "Qwen3-VL-8B", "", "Vision Language Model", C); r += 1
param_row(ws1, r, "Modelo LLM", "Qwen3-VL-8B", "", "Large Language Model (puede ser el mismo)", C); r += 1
param_row(ws1, r, "VLM image tokens", 550, "tok", "Tokens por imagen en el VLM", C); IMG_TOK = r; r += 1
param_row(ws1, r, "VLM output tokens/call", 115, "tok", "Tokens de salida por llamada VLM", C); VLM_OUT = r; r += 1
param_row(ws1, r, "LLM output tokens/call", 60, "tok", "Tokens de salida por llamada LLM", C); LLM_OUT = r; r += 1
param_row(ws1, r, "VLM VRAM requerida", 18, "GB", "Memoria GPU necesaria para el modelo VLM (incluye KV cache)", C); VRAM_ROW = r; r += 1
param_row(ws1, r, "GPU aggregate tok/s (batched)", 3500, "tok/s", "Throughput batched total del GPU (H100 con vLLM)", C); GPU_TOKS = r; r += 1
param_row(ws1, r, "VLM latencia por request", 2.3, "s", "Tiempo promedio por request VLM (prefill+decode)", C); VLM_LAT = r; r += 1
param_row(ws1, r, "LLM latencia por request", 2.3, "s", "Tiempo promedio por request LLM", C); LLM_LAT = r; r += 1

style_section(ws1, r, C, "Evidencia"); r += 1
param_row(ws1, r, "Pre-evento clip", 3, "s", "Segundos antes del evento", C); PRE_S = r; r += 1
param_row(ws1, r, "Post-evento clip", 3, "s", "Segundos despues del evento", C); POST_S = r; r += 1
calc_row(ws1, r, "Tamano clip promedio", f"=({B(PRE_S)}+{B(POST_S)})*{B(BR_ROW)}/8+0.05", "MB", "=(pre+post)*bitrate/8 + 0.05 metadata", NUM_DEC, C); CLIP_MB = r; r += 1
param_row(ws1, r, "Tamano evento PostgreSQL", 9.4, "KB", "Metadata por evento en DB", C); EVT_KB = r; r += 1

# ── Named references (cell addresses for formulas)
def B(row): return f"B{row}"

# ══════════════════════════════════════════════════════════════════════
#  SHEET 2: CALCULOS
# ══════════════════════════════════════════════════════════════════════
ws2 = wb.create_sheet("2. Calculos")
ws2.sheet_properties.tabColor = "2E7D32"
ws2.column_dimensions["A"].width = 45
ws2.column_dimensions["B"].width = 20
ws2.column_dimensions["C"].width = 12
ws2.column_dimensions["D"].width = 55

P = "'1. Parametros'!"  # prefix for cross-sheet refs
r = 1
style_section(ws2, r, C, "CALCULOS DE INFRAESTRUCTURA"); r += 1
set_row(ws2, r, ["Metrica", "Valor", "Unidad", "Formula"]); style_header(ws2, r, C); r += 1

# Prompt groups
style_section(ws2, r, C, "Prompt Groups"); r += 1
calc_row(ws2, r, "Prompt groups", f"=CEILING({P}{B(EVT_ROW)}/{P}{B(EPP_ROW)},1)", "groups", f"=CEILING(eventos/events_per_prompt, 1)", NUM_FMT, C); PG_ROW = r; r += 1

# Token calculations
style_section(ws2, r, C, "Consumo de Tokens"); r += 1
calc_row(ws2, r, "VLM calls/hora (total)", f"=(3600/{P}{B(F_ROW)})*{P}{B(N_ROW)}*B{PG_ROW}", "calls/hr", "=(3600/f) * N * promptGroups", NUM_FMT, C); VLM_CALLS = r; r += 1
calc_row(ws2, r, "LLM calls/hora (total)", f"=(3600/({P}{B(F_ROW)}*{P}{B(BS_ROW)}))*{P}{B(N_ROW)}*B{PG_ROW}", "calls/hr", "=(3600/(f*Bs)) * N * promptGroups", NUM_FMT, C); LLM_CALLS = r; r += 1
calc_row(ws2, r, "VLM tokens input/call", f"={P}{B(IMG_TOK)}+25", "tok", "=imageTokens + 25 (prompt overhead)", NUM_FMT, C); VLM_IN_TOK = r; r += 1
calc_row(ws2, r, "VLM tokens/hora", f"=B{VLM_CALLS}*(B{VLM_IN_TOK}+{P}{B(VLM_OUT)})", "tok/hr", "=vlmCalls * (inputTok + outputTok)", NUM_FMT, C); VLM_TOK_HR = r; r += 1
calc_row(ws2, r, "LLM tokens input/call", f"={P}{B(BS_ROW)}*110+175", "tok", "=Bs*110 + 175 (stories + schema)", NUM_FMT, C); LLM_IN_TOK = r; r += 1
calc_row(ws2, r, "LLM tokens/hora", f"=B{LLM_CALLS}*(B{LLM_IN_TOK}+{P}{B(LLM_OUT)})", "tok/hr", "=llmCalls * (inputTok + outputTok)", NUM_FMT, C); LLM_TOK_HR = r; r += 1
calc_row(ws2, r, "TOTAL tokens/hora", f"=B{VLM_TOK_HR}+B{LLM_TOK_HR}", "tok/hr", "=VLM + LLM", NUM_FMT, C); TOT_TOK = r; r += 1
calc_row(ws2, r, "TOTAL tokens/mes", f"=B{TOT_TOK}*{P}{B(HRS_ROW)}*30", "tok/mes", "=tokHr * hrsDay * 30", NUM_FMT, C); TOT_TOK_MO = r; r += 1

# GPU
style_section(ws2, r, C, "GPU Sizing"); r += 1
calc_row(ws2, r, "VLM output tok/s requeridos", f"=B{VLM_CALLS}*{P}{B(VLM_OUT)}/3600", "tok/s", "=vlmCalls * vlmOutTok / 3600", NUM_DEC, C); VLM_RPS = r; r += 1
calc_row(ws2, r, "LLM output tok/s requeridos", f"=B{LLM_CALLS}*{P}{B(LLM_OUT)}/3600", "tok/s", "=llmCalls * llmOutTok / 3600", NUM_DEC, C); LLM_RPS = r; r += 1
calc_row(ws2, r, "Total output tok/s requeridos", f"=B{VLM_RPS}+B{LLM_RPS}", "tok/s", "=VLM + LLM", NUM_DEC, C); TOT_RPS = r; r += 1
calc_row(ws2, r, "GPUs necesarias (H100 @ batched)", f"=CEILING(B{TOT_RPS}/{P}{B(GPU_TOKS)},1)", "GPUs", f"=CEILING(tokReq / gpuTokS, 1)", NUM_FMT, C); GPU_CNT = r; r += 1
calc_row(ws2, r, "GPU utilization", f"=B{TOT_RPS}/{P}{B(GPU_TOKS)}/B{GPU_CNT}", "%", "=tokReq / (gpuTokS * gpuCount)", PCT_FMT, C); r += 1

# Compute
style_section(ws2, r, C, "Computo (CPU / RAM)"); r += 1
calc_row(ws2, r, "Engine CPU", f"=MAX(2,CEILING({P}{B(N_ROW)}/8,1))", "cores", "=max(2, ceil(N/8))", NUM_FMT, C); ENG_CPU = r; r += 1
calc_row(ws2, r, "Engine RAM", f"={P}{B(N_ROW)}*14.5/1024+0.2", "GB", "=N*14.5MB/1024 + 200MB overhead", NUM_DEC, C); ENG_RAM = r; r += 1
calc_row(ws2, r, "BFF CPU", f"=MAX(1,CEILING({P}{B(N_ROW)}/16,1))", "cores", "=max(1, ceil(N/16))", NUM_FMT, C); BFF_CPU = r; r += 1
calc_row(ws2, r, "BFF RAM", f"=(256+{P}{B(N_ROW)}*8)/1024", "GB", "=(256 + N*8) MB", NUM_DEC, C); BFF_RAM = r; r += 1
calc_row(ws2, r, "MediaMTX CPU", f"=MAX(1,CEILING({P}{B(N_ROW)}/8,1))", "cores", "=max(1, ceil(N/8))", NUM_FMT, C); MTX_CPU = r; r += 1
calc_row(ws2, r, "MediaMTX RAM", f"=({P}{B(N_ROW)}*16+128)/1024", "GB", "=(N*16+128) MB", NUM_DEC, C); MTX_RAM = r; r += 1
calc_row(ws2, r, "PostgreSQL CPU", 4, "cores", "HA cluster fijo", NUM_FMT, C); PG_CPU = r; r += 1
calc_row(ws2, r, "PostgreSQL RAM", 8, "GB", "HA cluster fijo", NUM_FMT, C); PG_RAM = r; r += 1
calc_row(ws2, r, "NATS CPU", 3, "cores", "Cluster 3 nodos", NUM_FMT, C); r += 1
calc_row(ws2, r, "NATS RAM", 1.5, "GB", "Cluster 3 nodos", NUM_DEC, C); r += 1
calc_row(ws2, r, "Redis CPU", 2, "cores", "Cluster para registry distribuido", NUM_FMT, C); r += 1
calc_row(ws2, r, "Redis RAM", 4, "GB", "Cluster para registry distribuido", NUM_FMT, C); r += 1
calc_row(ws2, r, "vLLM server CPU", 2, "cores", "Python server overhead (inferencia en GPU)", NUM_FMT, C); VLLM_CPU = r; r += 1
calc_row(ws2, r, "Monitoring (Prometheus+Grafana)", 4, "cores", "Observabilidad", NUM_FMT, C); r += 1
calc_row(ws2, r, "Monitoring RAM", 8, "GB", "", NUM_FMT, C); r += 1
calc_row(ws2, r, "TOTAL CPU requerido", f"=B{ENG_CPU}+B{BFF_CPU}+B{MTX_CPU}+B{PG_CPU}+3+2+B{VLLM_CPU}+4+1", "cores", "=sum de todos los componentes + web + minIO", NUM_FMT, C); TOT_CPU = r; r += 1
calc_row(ws2, r, "TOTAL RAM requerido", f"=B{ENG_RAM}+B{BFF_RAM}+B{MTX_RAM}+B{PG_RAM}+1.5+4+8+2", "GB", "=sum de todos los componentes", NUM_DEC, C); TOT_RAM = r; r += 1

# Storage
style_section(ws2, r, C, "Almacenamiento"); r += 1
calc_row(ws2, r, "Eventos totales/hora", f"={P}{B(N_ROW)}*{P}{B(FREQ_ROW)}*{P}{B(EVT_ROW)}", "evt/hr", "=N * freqPerEvt * numEventos", NUM_FMT, C); EVTH = r; r += 1
calc_row(ws2, r, "Eventos totales/anio", f"=B{EVTH}*{P}{B(HRS_ROW)}*365", "evt/yr", "=evtHr * hrsDay * 365", NUM_FMT, C); EVTY = r; r += 1
calc_row(ws2, r, "PostgreSQL storage (horizonte)", f"=B{EVTY}*{P}{B(RET_ROW)}*{P}{B(EVT_KB)}/1e6", "GB", "=evtYear * retAnios * 9.4KB / 1e6", NUM_DEC, C); PG_STO = r; r += 1
calc_row(ws2, r, "MinIO evidencia (horizonte)", f"=B{EVTY}*{P}{B(RET_ROW)}*{P}{B(CLIP_MB)}/1000", "GB", "=evtYear * retAnios * clipSizeMB / 1000", NUM_DEC, C); MINIO_STO = r; r += 1
calc_row(ws2, r, "MinIO evidencia (horizonte TB)", f"=B{MINIO_STO}/1000", "TB", "=GB/1000", NUM_DEC, C); MINIO_TB = r; r += 1
calc_row(ws2, r, "MediaMTX rolling", f"={P}{B(N_ROW)}*{P}{B(BR_ROW)}*{P}{B(REC_ROW)}*60/8/1000", "GB", "=N * bitrate * retMin * 60 / 8 / 1000", NUM_DEC, C); MTX_STO = r; r += 1
calc_row(ws2, r, "TOTAL storage", f"=B{PG_STO}+B{MINIO_STO}+B{MTX_STO}+20", "GB", "=PG + MinIO + MediaMTX + 20GB OS", NUM_DEC, C); TOT_STO = r; r += 1

# Network
style_section(ws2, r, C, "Red"); r += 1
calc_row(ws2, r, "Bandwidth ingest", f"={P}{B(N_ROW)}*{P}{B(BR_ROW)}", "Mbps", "=N * bitrate (cameras→MediaMTX)", NUM_DEC, C); BW_IN = r; r += 1
calc_row(ws2, r, "Bandwidth engine reads", f"={P}{B(N_ROW)}*{P}{B(BR_ROW)}", "Mbps", "=N * bitrate (MediaMTX→Engine)", NUM_DEC, C); BW_ENG = r; r += 1
calc_row(ws2, r, "Bandwidth viewers", f"={P}{B(VW_ROW)}*{P}{B(BR_ROW)}", "Mbps", "=viewers * bitrate (sin transcodificacion)", NUM_DEC, C); BW_VW = r; r += 1
calc_row(ws2, r, "TOTAL bandwidth", f"=B{BW_IN}+B{BW_ENG}+B{BW_VW}", "Mbps", "=ingest + engine + viewers", NUM_DEC, C); TOT_BW = r; r += 1

# Latency
style_section(ws2, r, C, "Latencia"); r += 1
# vlmBatches = max(1, ceil(Bs/Bf)); latency = vlmBatches * (Bf*f + pg*Bf*vlmLat) + llmLat
calc_row(ws2, r, "VLM batches para stories", f"=MAX(1,CEILING({P}{B(BS_ROW)}/{P}{B(BF_ROW)},1))", "batches", "=max(1, ceil(Bs/Bf))", NUM_FMT, C); VLM_BATCHES = r; r += 1
calc_row(ws2, r, "Latencia estimada", f"=B{VLM_BATCHES}*({P}{B(BF_ROW)}*{P}{B(F_ROW)}+B{PG_ROW}*{P}{B(BF_ROW)}*{P}{B(VLM_LAT)})+{P}{B(LLM_LAT)}", "s", "=vlmBatches*(Bf*f + pg*Bf*vlmLat) + llmLat", NUM_DEC, C); r += 1

# ══════════════════════════════════════════════════════════════════════
#  SHEET 3: HARDWARE
# ══════════════════════════════════════════════════════════════════════
ws3 = wb.create_sheet("3. Hardware")
ws3.sheet_properties.tabColor = "E65100"
C3 = 7
for i, w in enumerate([40, 30, 10, 15, 15, 15, 40], 1):
    ws3.column_dimensions[get_column_letter(i)].width = w

r = 1
style_section(ws3, r, C3, "HARDWARE — CAPEX"); r += 1
set_row(ws3, r, ["Item", "Especificaciones", "Qty", "Precio Unit.", "Subtotal", "Watts", "Notas"])
style_header(ws3, r, C3); r += 1

hw_items = [
    ("GPU / Model Serving", "", "", "", "", "", ""),
    ("NVIDIA DGX H100", "8x H100 80GB, 2x Xeon, 2TB RAM, 30TB NVMe", 1, 300000, None, 10200, "Model serving (VLM+LLM)"),
    ("GPU spare/HA", "1x H100 en servidor adicional", 1, 40000, None, 1500, "Redundancia GPU"),
    ("Computo General", "", "", "", "", "", ""),
    ("Servidor worker (Engine/BFF/MTX)", "2x Xeon Gold 64c, 256GB RAM, 2TB NVMe, 2x25GbE", 3, 25000, None, 1500, "Ejecutan Engine, BFF, MediaMTX pods"),
    ("Control plane OpenShift", "16c, 64GB RAM, 500GB NVMe", 3, 8000, None, 500, "K8s masters"),
    ("Infra node (Redis, monitoring)", "16c, 128GB RAM, 1TB NVMe", 2, 12000, None, 500, "Redis cluster, Prometheus, Grafana"),
    ("Almacenamiento", "", "", "", "", "", ""),
    ("Servidor MinIO (evidencia)", "72-bay, 48x18TB HDD RAID6, SSD cache", 1, 100000, None, 1500, "~400TB util para evidencia"),
    ("PostgreSQL server (HA)", "32c, 128GB RAM, 4x4TB NVMe RAID10", 2, 20000, None, 800, "Primary + standby"),
    ("Networking", "", "", "", "", "", ""),
    ("Switch core 25GbE", "48x25GbE + 8x100GbE uplink", 2, 15000, None, 400, "Backbone HA"),
    ("Switch acceso PoE", "48x 1GbE PoE+", 22, 1200, None, 370, "1000 camaras / 48 puertos"),
    ("Cableado estructurado", "Cat6A + fibra backbone", 1, 15000, None, 0, "Lote completo"),
    ("Infraestructura Fisica", "", "", "", "", "", ""),
    ("Rack 42U", "Con PDU redundante", 3, 3000, None, 0, ""),
    ("UPS 30kVA", "30 min autonomia", 2, 15000, None, 0, "Proteccion electrica"),
    ("Aire acondicionado precision", "25kW para sala servidores", 1, 20000, None, 2500, "Cooling dedicado"),
]

hw_start = r
for item in hw_items:
    name, spec, qty, price, sub, watts, notes = item
    if qty == "":
        # Section separator
        style_section(ws3, r, C3, name)
        r += 1
        continue
    row_r = r
    ws3.cell(row=r, column=1, value=name)
    ws3.cell(row=r, column=2, value=spec)
    ws3.cell(row=r, column=3, value=qty).fill = PARAM_FILL
    ws3.cell(row=r, column=4, value=price).number_format = USD_FMT2
    ws3.cell(row=r, column=4).fill = PARAM_FILL
    ws3.cell(row=r, column=5, value=f"=C{r}*D{r}").number_format = USD_FMT2
    ws3.cell(row=r, column=5).fill = CALC_FILL
    ws3.cell(row=r, column=6, value=watts).number_format = NUM_FMT
    ws3.cell(row=r, column=7, value=notes)
    style_row(ws3, r, C3)
    r += 1

hw_end = r - 1
# Totals
set_row(ws3, r, ["TOTAL HARDWARE", "", "", "", f"=SUM(E{hw_start}:E{hw_end})", f"=SUM(F{hw_start}:F{hw_end})", ""], TOTAL_FILL, USD_FMT2, True)
ws3.cell(row=r, column=5).number_format = USD_FMT2
ws3.cell(row=r, column=6).number_format = NUM_FMT
HW_TOTAL_ROW = r; HW_WATTS_ROW = r
r += 1

# ══════════════════════════════════════════════════════════════════════
#  SHEET 4: SOFTWARE & LICENCIAS
# ══════════════════════════════════════════════════════════════════════
ws4 = wb.create_sheet("4. Software")
ws4.sheet_properties.tabColor = "6A1B9A"
C4 = 5
ws4.column_dimensions["A"].width = 45
ws4.column_dimensions["B"].width = 18
ws4.column_dimensions["C"].width = 18
ws4.column_dimensions["D"].width = 18
ws4.column_dimensions["E"].width = 40

r = 1
style_section(ws4, r, C4, "LICENCIAMIENTO Y SOFTWARE"); r += 1
set_row(ws4, r, ["Item", "Costo/anio", "Costo 3 anios", "Tipo", "Notas"]); style_header(ws4, r, C4); r += 1

sw_items = [
    ("Red Hat OpenShift Container Platform (~350 cores)", 65000, "Subscription", "Orquestacion de contenedores"),
    ("Red Hat OpenShift AI", 25000, "Add-on", "GPU management, model serving (KServe)"),
    ("RHEL AI (nodos GPU)", 5000, "Subscription", "OS para nodos con GPU"),
    ("PostgreSQL Enterprise (Crunchy/EDB)", 15000, "Subscription", "HA, backups, monitoring"),
    ("Harbor Registry (open source)", 0, "Open source", "Registry de imagenes Docker"),
    ("Prometheus + Grafana (open source)", 0, "Open source", "Monitoring y dashboards"),
    ("NATS (open source)", 0, "Open source", "Message broker"),
    ("Redis (open source)", 0, "Open source", "Distributed registry"),
    ("Cert-Manager (open source)", 0, "Open source", "TLS certificates"),
    ("Velero (open source)", 0, "Open source", "K8s backup"),
]

sw_start = r
for name, cost, tipo, notes in sw_items:
    ws4.cell(row=r, column=1, value=name)
    ws4.cell(row=r, column=2, value=cost).number_format = USD_FMT2
    ws4.cell(row=r, column=2).fill = PARAM_FILL
    ws4.cell(row=r, column=3, value=f"=B{r}*3").number_format = USD_FMT2
    ws4.cell(row=r, column=3).fill = CALC_FILL
    ws4.cell(row=r, column=4, value=tipo)
    ws4.cell(row=r, column=5, value=notes)
    style_row(ws4, r, C4)
    r += 1

sw_end = r - 1
set_row(ws4, r, ["TOTAL LICENCIAS/ANIO", f"=SUM(B{sw_start}:B{sw_end})", f"=SUM(C{sw_start}:C{sw_end})", "", ""], TOTAL_FILL, USD_FMT2, True)
SW_TOTAL_ROW = r
r += 1

# ══════════════════════════════════════════════════════════════════════
#  SHEET 5: INGENIERIA
# ══════════════════════════════════════════════════════════════════════
ws5 = wb.create_sheet("5. Ingenieria")
ws5.sheet_properties.tabColor = "00695C"
C5 = 5
ws5.column_dimensions["A"].width = 50
ws5.column_dimensions["B"].width = 12
ws5.column_dimensions["C"].width = 15
ws5.column_dimensions["D"].width = 18
ws5.column_dimensions["E"].width = 45

r = 1
style_section(ws5, r, C5, "INGENIERIA Y DESARROLLO"); r += 1
set_row(ws5, r, ["Fase", "Horas", "Tarifa (USD/hr)", "Subtotal", "Descripcion"]); style_header(ws5, r, C5); r += 1

eng_items = [
    ("Desarrollo: Camera Sharding Service", 160, 200, "Coordinador para distribuir camaras entre engines"),
    ("Desarrollo: Distributed Registry (Redis)", 120, 200, "Reemplazar singleton por Redis"),
    ("Desarrollo: Health Check Service", 120, 200, "Heartbeat y deteccion de desconexion"),
    ("Desarrollo: Notification Service", 160, 200, "Email, webhook, Slack, SMS"),
    ("Desarrollo: Multi-sitio y zonas", 200, 200, "Sites, zones, RBAC por sitio"),
    ("Desarrollo: Audit Logging", 80, 200, "Tabla de auditoria inmutable"),
    ("Desarrollo: Evidence Lifecycle Manager", 80, 200, "Cleanup y archivado automatico"),
    ("Desarrollo: Rate Limiting", 40, 200, "Middleware Redis-backed"),
    ("Desarrollo: Webhook Dispatcher", 80, 200, "Integracion con sistemas externos"),
    ("Desarrollo: DB Partitioning", 60, 200, "Particionamiento de events table"),
    ("Desarrollo: API Gateway integration", 60, 200, "Kong o similar"),
    ("Arquitectura e integracion OpenShift", 200, 250, "Diseno de la plataforma completa"),
    ("Deployment y configuracion", 200, 200, "Instalacion en infraestructura"),
    ("Integracion de 1000 camaras", 400, 150, "Configuracion de cada camara"),
    ("Testing, QA, pen-test", 200, 200, "Pruebas funcionales y de seguridad"),
    ("Capacitacion operadores", 80, 150, "Training del equipo del cliente"),
]

eng_start = r
for name, hrs, rate, desc in eng_items:
    ws5.cell(row=r, column=1, value=name)
    ws5.cell(row=r, column=2, value=hrs).fill = PARAM_FILL
    ws5.cell(row=r, column=2).number_format = NUM_FMT
    ws5.cell(row=r, column=3, value=rate).fill = PARAM_FILL
    ws5.cell(row=r, column=3).number_format = USD_FMT2
    ws5.cell(row=r, column=4, value=f"=B{r}*C{r}").number_format = USD_FMT2
    ws5.cell(row=r, column=4).fill = CALC_FILL
    ws5.cell(row=r, column=5, value=desc)
    style_row(ws5, r, C5)
    r += 1

eng_end = r - 1
set_row(ws5, r, ["TOTAL INGENIERIA", f"=SUM(B{eng_start}:B{eng_end})", "", f"=SUM(D{eng_start}:D{eng_end})", ""], TOTAL_FILL, None, True)
ws5.cell(row=r, column=2).number_format = NUM_FMT
ws5.cell(row=r, column=4).number_format = USD_FMT2
ENG_TOTAL_ROW = r
r += 1

# ══════════════════════════════════════════════════════════════════════
#  SHEET 6: OPEX
# ══════════════════════════════════════════════════════════════════════
ws6 = wb.create_sheet("6. OPEX")
ws6.sheet_properties.tabColor = "EF6C00"
C6 = 4
ws6.column_dimensions["A"].width = 45
ws6.column_dimensions["B"].width = 18
ws6.column_dimensions["C"].width = 12
ws6.column_dimensions["D"].width = 55

r = 1
style_section(ws6, r, C6, "COSTOS OPERATIVOS (OPEX ANUAL)"); r += 1
set_row(ws6, r, ["Item", "Costo/anio", "Unidad", "Formula"]); style_header(ws6, r, C6); r += 1

# Energy
style_section(ws6, r, C6, "Energia"); r += 1
param_row(ws6, r, "Costo electricidad", 0.10, "USD/kWh", "Tarifa local", C6); ELEC_COST = r; r += 1
param_row(ws6, r, "PUE", 1.4, "", "Power Usage Effectiveness (1.0=perfecto, 1.4=tipico)", C6); PUE_ROW = r; r += 1
calc_row(ws6, r, "Consumo total hardware", f"='3. Hardware'!F{HW_TOTAL_ROW}", "W", "=suma watts de hardware", NUM_FMT, C6); WATTS = r; r += 1
calc_row(ws6, r, "Consumo con PUE", f"=B{WATTS}*B{PUE_ROW}", "W", "=watts * PUE", NUM_FMT, C6); WATTS_PUE = r; r += 1
calc_row(ws6, r, "kWh/anio", f"=B{WATTS_PUE}/1000*24*365", "kWh", "=W/1000 * 24h * 365d", NUM_FMT, C6); KWH = r; r += 1
calc_row(ws6, r, "Costo energia/anio", f"=B{KWH}*B{ELEC_COST}", "USD/yr", "=kWh * $/kWh", USD_FMT2, C6); ENERGY = r; r += 1

style_section(ws6, r, C6, "Otros OPEX"); r += 1
param_row(ws6, r, "Licencias software/anio", f"='4. Software'!B{SW_TOTAL_ROW}", "USD/yr", "=total de sheet Software", C6)
ws6.cell(row=r, column=2).number_format = USD_FMT2; LIC_OPEX = r; r += 1
param_row(ws6, r, "Expansion storage/anio", 25000, "USD/yr", "~120TB adicionales de discos/anio", C6)
ws6.cell(row=r, column=2).number_format = USD_FMT2; STO_EXP = r; r += 1
param_row(ws6, r, "Operador/SRE (1 FTE)", 80000, "USD/yr", "Administracion y operacion", C6)
ws6.cell(row=r, column=2).number_format = USD_FMT2; SRE = r; r += 1
param_row(ws6, r, "Soporte hardware post-garantia", 20000, "USD/yr", "Mantenimiento preventivo", C6)
ws6.cell(row=r, column=2).number_format = USD_FMT2; HW_SUP = r; r += 1

r += 1
set_row(ws6, r, ["TOTAL OPEX/ANIO", f"=B{ENERGY}+B{LIC_OPEX}+B{STO_EXP}+B{SRE}+B{HW_SUP}", "USD/yr", ""], TOTAL_FILL, USD_FMT2, True)
OPEX_TOTAL = r; r += 1
calc_row(ws6, r, "OPEX/mes", f"=B{OPEX_TOTAL}/12", "USD/mo", "=anual/12", USD_FMT2, C6); OPEX_MO = r; r += 1

# ══════════════════════════════════════════════════════════════════════
#  SHEET 7: TCO RESUMEN
# ══════════════════════════════════════════════════════════════════════
ws7 = wb.create_sheet("7. TCO Resumen")
ws7.sheet_properties.tabColor = "C62828"
C7 = 4
ws7.column_dimensions["A"].width = 40
ws7.column_dimensions["B"].width = 22
ws7.column_dimensions["C"].width = 22
ws7.column_dimensions["D"].width = 22

r = 1
style_section(ws7, r, C7, "RESUMEN — TCO (Total Cost of Ownership)"); r += 1

style_section(ws7, r, C7, "CAPEX"); r += 1
set_row(ws7, r, ["Concepto", "Monto", "", ""]); style_header(ws7, r, C7); r += 1

ws7.cell(row=r, column=1, value="Hardware")
ws7.cell(row=r, column=2, value=f"='3. Hardware'!E{HW_TOTAL_ROW}").number_format = USD_FMT2
style_row(ws7, r, C7); CPX_HW = r; r += 1

ws7.cell(row=r, column=1, value="Licencias (anio 1)")
ws7.cell(row=r, column=2, value=f"='4. Software'!B{SW_TOTAL_ROW}").number_format = USD_FMT2
style_row(ws7, r, C7); CPX_SW = r; r += 1

ws7.cell(row=r, column=1, value="Ingenieria y desarrollo")
ws7.cell(row=r, column=2, value=f"='5. Ingenieria'!D{ENG_TOTAL_ROW}").number_format = USD_FMT2
style_row(ws7, r, C7); CPX_ENG = r; r += 1

set_row(ws7, r, ["TOTAL CAPEX", f"=B{CPX_HW}+B{CPX_SW}+B{CPX_ENG}", "", ""], TOTAL_FILL, USD_FMT2, True)
CAPEX_ROW = r; r += 2

# TCO
style_section(ws7, r, C7, "TCO"); r += 1
set_row(ws7, r, ["Horizonte", "CAPEX", "OPEX acumulado", "TCO"]); style_header(ws7, r, C7); r += 1

for years in [1, 3, 5]:
    ws7.cell(row=r, column=1, value=f"{years} anio{'s' if years > 1 else ''}")
    ws7.cell(row=r, column=2, value=f"=B{CAPEX_ROW}").number_format = USD_FMT2
    ws7.cell(row=r, column=3, value=f"='6. OPEX'!B{OPEX_TOTAL}*{years}").number_format = USD_FMT2
    ws7.cell(row=r, column=4, value=f"=B{r}+C{r}").number_format = USD_FMT2
    fill = TOTAL_FILL if years == 3 else None
    style_row(ws7, r, C7, fill)
    if years == 3:
        for c in range(1, C7 + 1):
            ws7.cell(row=r, column=c).font = TOTAL_FONT
    if years == 3: TCO3_ROW = r
    r += 1

r += 1
style_section(ws7, r, C7, "METRICAS"); r += 1
set_row(ws7, r, ["Metrica", "Valor", "", ""]); style_header(ws7, r, C7); r += 1

ws7.cell(row=r, column=1, value="Costo/camara/mes (3y)")
ws7.cell(row=r, column=2, value=f"=D{TCO3_ROW}/36/'1. Parametros'!B{N_ROW}").number_format = USD_FMT_DEC
style_row(ws7, r, C7, CALC_FILL); r += 1

ws7.cell(row=r, column=1, value="Costo/evento detectado (3y)")
ws7.cell(row=r, column=2, value=f"=D{TCO3_ROW}/('2. Calculos'!B{EVTY}*3)").number_format = '$#,##0.000'
style_row(ws7, r, C7, CALC_FILL); r += 1

ws7.cell(row=r, column=1, value="OPEX mensual")
ws7.cell(row=r, column=2, value=f"='6. OPEX'!B{OPEX_MO}").number_format = USD_FMT2
style_row(ws7, r, C7, CALC_FILL); r += 1

# ── COST PER EVENT TYPE (full monthly cost of monitoring one event) ──
r += 1
style_section(ws7, r, C7, "COSTO MENSUAL POR TIPO DE EVENTO (vigilancia completa)"); r += 1
set_row(ws7, r, ["Concepto", "Valor", "Unidad", "Formula"]); style_header(ws7, r, C7); r += 1

# Monthly cost base (TCO/36)
ws7.cell(row=r, column=1, value="Costo mensual total (TCO 3y / 36)")
ws7.cell(row=r, column=2, value=f"=D{TCO3_ROW}/36").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
ws7.cell(row=r, column=4, value="=TCO_3y / 36 meses")
style_row(ws7, r, C7, CALC_FILL); MONTHLY_TOTAL = r; r += 1

# Processing cost (GPU + Engine + BFF + MediaMTX + NATS + monitoring — everything except evidence storage)
# Approximate: total monthly - evidence storage monthly
# Evidence storage monthly = events/month * clip_size / 1000 * $/GB_month
# But $/GB_month is hard to derive... simplify: evidence storage is MinIO CAPEX amortized
# Simpler: processing share = total cost * (1 - evidence_storage_fraction)
# Even simpler for the user: just split by processing vs evidence

ws7.cell(row=r, column=1, value="Costo procesamiento mensual (GPU+compute+infra)")
ws7.cell(row=r, column=2, value=f"=B{MONTHLY_TOTAL}*0.85").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
ws7.cell(row=r, column=4, value="~85% del costo total es procesamiento (GPU, compute, licencias, energia)")
style_row(ws7, r, C7, CALC_FILL); PROC_MONTHLY = r; r += 1

ws7.cell(row=r, column=1, value="Costo evidencia mensual (storage clips+DB)")
ws7.cell(row=r, column=2, value=f"=B{MONTHLY_TOTAL}*0.15").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
ws7.cell(row=r, column=4, value="~15% del costo total es almacenamiento de evidencia")
style_row(ws7, r, C7, CALC_FILL); EVID_MONTHLY = r; r += 1

r += 1
ws7.cell(row=r, column=1, value="Prompt groups")
ws7.cell(row=r, column=2, value=f"='2. Calculos'!B{PG_ROW}").number_format = NUM_FMT
ws7.cell(row=r, column=3, value="groups")
ws7.cell(row=r, column=4, value="=ceil(total_eventos / eventos_por_prompt)")
style_row(ws7, r, C7); EVT_PG = r; r += 1

ws7.cell(row=r, column=1, value="Eventos por prompt group")
ws7.cell(row=r, column=2, value=f"='1. Parametros'!B{EPP_ROW}").number_format = NUM_FMT
ws7.cell(row=r, column=3, value="evt/group")
style_row(ws7, r, C7); EVT_PER_GRP = r; r += 1

ws7.cell(row=r, column=1, value="Total tipos de evento")
ws7.cell(row=r, column=2, value=f"='1. Parametros'!B{EVT_ROW}").number_format = NUM_FMT
ws7.cell(row=r, column=3, value="eventos")
style_row(ws7, r, C7); EVT_TOTAL = r; r += 1

r += 1
style_section(ws7, r, C7, "Desglose por tipo de evento"); r += 1

# 1. Processing share: 1 event = 1/events_in_group share of 1 group's cost
# Cost per prompt group per month = processing_monthly / prompt_groups
# Cost per event (processing) = cost_per_group / events_per_group
ws7.cell(row=r, column=1, value="(a) Costo procesamiento por prompt group /mes")
ws7.cell(row=r, column=2, value=f"=B{PROC_MONTHLY}/B{EVT_PG}").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
ws7.cell(row=r, column=4, value="=costo_procesamiento / num_prompt_groups")
style_row(ws7, r, C7, CALC_FILL); COST_PER_GRP = r; r += 1

ws7.cell(row=r, column=1, value="(b) Share procesamiento por evento /mes")
ws7.cell(row=r, column=2, value=f"=B{COST_PER_GRP}/MIN(B{EVT_PER_GRP},B{EVT_TOTAL})").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
ws7.cell(row=r, column=4, value="=costo_por_group / eventos_en_el_grupo (1/12 del grupo)")
style_row(ws7, r, C7, CALC_FILL); PROC_PER_EVT = r; r += 1

# 2. Detections per event type per month
ws7.cell(row=r, column=1, value="(c) Detecciones mensuales por tipo de evento")
ws7.cell(row=r, column=2, value=f"='1. Parametros'!B{FREQ_ROW}*'1. Parametros'!B{N_ROW}*'1. Parametros'!B{HRS_ROW}*30").number_format = NUM_FMT
ws7.cell(row=r, column=3, value="detecciones/mes")
ws7.cell(row=r, column=4, value="=freq_evt_hr × N_camaras × hrs_dia × 30 dias")
style_row(ws7, r, C7, CALC_FILL); DET_PER_EVT = r; r += 1

# 3. Evidence cost per event type = proportional share of evidence storage
ws7.cell(row=r, column=1, value="(d) Costo evidencia por tipo de evento /mes")
ws7.cell(row=r, column=2, value=f"=B{EVID_MONTHLY}/B{EVT_TOTAL}").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
ws7.cell(row=r, column=4, value="=costo_evidencia_total / num_eventos (proporcional a detecciones)")
style_row(ws7, r, C7, CALC_FILL); EVID_PER_EVT = r; r += 1

# 4. Total cost per event type per month
r += 1
ws7.cell(row=r, column=1, value="COSTO TOTAL POR TIPO DE EVENTO /MES")
ws7.cell(row=r, column=2, value=f"=B{PROC_PER_EVT}+B{EVID_PER_EVT}").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
ws7.cell(row=r, column=4, value="=share_procesamiento + share_evidencia")
style_row(ws7, r, C7, TOTAL_FILL)
for c in range(1, C7 + 1):
    ws7.cell(row=r, column=c).font = TOTAL_FONT
EVT_COST_TOTAL = r; r += 1

# Breakdown label
ws7.cell(row=r, column=1, value="  Incluye:")
ws7.cell(row=r, column=2, value="")
style_row(ws7, r, C7); r += 1
ws7.cell(row=r, column=1, value=f"  - Procesamiento (1/{'{'}evt_per_group{'}'} del grupo de prompt)")
ws7.cell(row=r, column=2, value=f"=B{PROC_PER_EVT}").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
style_row(ws7, r, C7); r += 1
ws7.cell(row=r, column=1, value="  - Evidencia (clips + DB de todas las detecciones)")
ws7.cell(row=r, column=2, value=f"=B{EVID_PER_EVT}").number_format = USD_FMT2
ws7.cell(row=r, column=3, value="USD/mes")
style_row(ws7, r, C7); r += 1
ws7.cell(row=r, column=1, value=f"  - Detecciones mensuales de este evento")
ws7.cell(row=r, column=2, value=f"=B{DET_PER_EVT}").number_format = NUM_FMT
ws7.cell(row=r, column=3, value="detecciones")
style_row(ws7, r, C7); r += 1
ws7.cell(row=r, column=1, value="  - Costo por deteccion individual")
ws7.cell(row=r, column=2, value=f"=IF(B{DET_PER_EVT}>0,B{EVID_PER_EVT}/B{DET_PER_EVT},0)").number_format = '$#,##0.0000'
ws7.cell(row=r, column=3, value="USD/deteccion")
ws7.cell(row=r, column=4, value="=costo_evidencia_evento / detecciones (solo storage, no procesamiento)")
style_row(ws7, r, C7); r += 1

r += 1

# Cloud comparison
r += 1
style_section(ws7, r, C7, "COMPARATIVA vs CLOUD API"); r += 1
set_row(ws7, r, ["Proveedor", "Input $/MTok", "Output $/MTok", "Costo/mes"]); style_header(ws7, r, C7); r += 1

cloud_providers = [
    ("GPT-4o", 2.50, 10.00),
    ("GPT-4o-mini", 0.15, 0.60),
    ("Claude Sonnet 4", 3.00, 15.00),
    ("Claude Haiku 4", 0.80, 4.00),
]

for name, inp, out in cloud_providers:
    ws7.cell(row=r, column=1, value=name)
    ws7.cell(row=r, column=2, value=inp).number_format = USD_FMT_DEC
    ws7.cell(row=r, column=2).fill = PARAM_FILL
    ws7.cell(row=r, column=3, value=out).number_format = USD_FMT_DEC
    ws7.cell(row=r, column=3).fill = PARAM_FILL
    # Monthly cost = (tokensVLM/hr * hrsDay * 30 * inputPrice + tokensVLM_output * outputPrice + same for LLM) / 1e6
    ws7.cell(row=r, column=4, value=f"=('2. Calculos'!B{VLM_TOK_HR}-'2. Calculos'!B{VLM_CALLS}*'1. Parametros'!B{VLM_OUT})*'1. Parametros'!B{HRS_ROW}*30/1e6*B{r} + '2. Calculos'!B{VLM_CALLS}*'1. Parametros'!B{VLM_OUT}*'1. Parametros'!B{HRS_ROW}*30/1e6*C{r} + ('2. Calculos'!B{LLM_TOK_HR}-'2. Calculos'!B{LLM_CALLS}*'1. Parametros'!B{LLM_OUT})*'1. Parametros'!B{HRS_ROW}*30/1e6*B{r} + '2. Calculos'!B{LLM_CALLS}*'1. Parametros'!B{LLM_OUT}*'1. Parametros'!B{HRS_ROW}*30/1e6*C{r}").number_format = USD_FMT2
    ws7.cell(row=r, column=4).fill = CALC_FILL
    style_row(ws7, r, C7)
    r += 1

r += 1
ws7.cell(row=r, column=1, value="Self-hosted mensual (OPEX + CAPEX/36)")
ws7.cell(row=r, column=2, value=f"='6. OPEX'!B{OPEX_MO}+B{CAPEX_ROW}/36").number_format = USD_FMT2
ws7.cell(row=r, column=2).fill = CALC_FILL
ws7.cell(row=r, column=2).font = TOTAL_FONT
style_row(ws7, r, C7, TOTAL_FILL)

# ── Save ──────────────────────────────────────────────────────────────
output_path = "/Users/uliseslazcano/Library/Mobile Documents/com~apple~CloudDocs/dev/argos/tools/sizing-calculator/Argos_1000cam_Sizing_TCO.xlsx"
wb.save(output_path)
print(f"Saved: {output_path}")
