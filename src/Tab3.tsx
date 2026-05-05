import { useEffect, useRef, useState } from "react";

/* ── MathJax loader ──────────────────────────────────────────────── */
let mathjaxLoaded = false;

function loadMathJax() {
  if (mathjaxLoaded) return;
  mathjaxLoaded = true;

  (window as any).MathJax = {
    tex: { inlineMath: [["\\(", "\\)"]], displayMath: [["\\[", "\\]"]] },
    svg: { fontCache: "global" },
    startup: {
      typeset: true,
    },
  };

  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js";
  s.async = true;
  document.head.appendChild(s);
}

function typesetMath(el: HTMLElement | null) {
  if (!el) return;
  const MJ = (window as any).MathJax;
  if (MJ?.typesetPromise) {
    MJ.typesetPromise([el]).catch(() => {});
  } else {
    setTimeout(() => typesetMath(el), 500);
  }
}

/* ── Navigation sections ─────────────────────────────────────────── */
const NAV = [
  ["intro", "Intro"],
  ["conceptual", "Modelo"],
  ["pipeline", "Pipeline"],
  ["gpu", "GPU"],
  ["tokens", "Tokens"],
  ["storage", "Storage"],
  ["compute", "Computo"],
  ["network", "Red"],
  ["latency", "Latencia"],
  ["urgency", "Urgencia"],
  ["frames", "Frames"],
  ["hardware", "Hardware"],
  ["costs", "Costos"],
  ["cloud", "vs Cloud"],
  ["validation", "Validacion"],
  ["summary", "Resumen"],
] as const;

/* ── Component ───────────────────────────────────────────────────── */
export default function Tab3() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState("intro");

  useEffect(() => {
    loadMathJax();
    typesetMath(containerRef.current);
  }, []);

  /* Intersection observer for active section tracking */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const sections = el.querySelectorAll<HTMLElement>("[data-section]");
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setActiveSection(e.target.getAttribute("data-section") || "");
          }
        }
      },
      { threshold: 0.2 }
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  const scrollTo = (id: string) => {
    containerRef.current?.querySelector(`[data-section="${id}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div>
      {/* Sticky nav pills */}
      <div
        className="sticky z-10 card p-3 flex flex-wrap gap-1.5 mb-6"
        style={{ top: 49, background: "var(--color-surface)" }}
      >
        <span className="text-[10px] font-bold uppercase tracking-widest self-center mr-1"
          style={{ color: "var(--color-text-muted)" }}>Ir a</span>
        {NAV.map(([id, label]) => (
          <button key={id} onClick={() => scrollTo(id)}
            className="px-2.5 py-1 text-xs font-medium rounded transition-colors"
            style={activeSection === id
              ? { background: "var(--color-primary)", color: "#fff" }
              : { background: "var(--color-primary-light)", color: "var(--color-primary)" }
            }>{label}</button>
        ))}
      </div>

      {/* Documentation content */}
      <div ref={containerRef} className="docs-root space-y-8">
        <style>{CSS}</style>

        {/* ====== SLIDE 1: Intro ====== */}
        <section data-section="intro" className="ds ds-hero">
          <div className="ds-badge">Documento Tecnico</div>
          <h2 className="ds-hero-title">Argos Sizing &amp; Cost Calculator</h2>
          <p className="ds-hero-sub">
            Fundamentos teoricos, formulas y supuestos del motor de calculo para
            dimensionamiento de infraestructura y costeo de despliegues de
            videovigilancia inteligente.
          </p>
        </section>

        {/* ====== SLIDE 2: Modelo Conceptual ====== */}
        <section data-section="conceptual" className="ds">
          <h2 className="ds-h2">Modelo Conceptual</h2>
          <p className="ds-desc">
            Argos traduce requerimientos de vigilancia en especificaciones de
            infraestructura. Cada despliegue se modela como un <b>caso de uso</b> compuesto
            por eventos a detectar.
          </p>
          <div className="ds-flow">
            <span className="ds-flow-step">Eventos a detectar</span>
            <span className="ds-flow-arrow">&#10140;</span>
            <span className="ds-flow-step">Parametros del pipeline</span>
            <span className="ds-flow-arrow">&#10140;</span>
            <span className="ds-flow-step ds-flow-hl">Requerimientos de infra</span>
            <span className="ds-flow-arrow">&#10140;</span>
            <span className="ds-flow-step">Hardware especifico</span>
            <span className="ds-flow-arrow">&#10140;</span>
            <span className="ds-flow-step">Costo total (TCO)</span>
          </div>
          <div className="ds-cards">
            <div className="ds-card"><h4>Caso de Uso</h4><p>Despliegue completo: \(N\) camaras observando \(M\) eventos, con parametros que determinan frecuencia y profundidad del analisis.</p></div>
            <div className="ds-card"><h4>Evento</h4><p>Unidad central. Se define por: que buscar, en cuantas camaras, a que frecuencia, con que frecuencia ocurre, y nivel de respuesta.</p></div>
            <div className="ds-card"><h4>Pipeline de IA</h4><p>Cadena VLM + LLM: un modelo de vision observa frames, y un modelo de lenguaje decide si el evento ocurrio.</p></div>
          </div>
          <div className="ds-info">
            <b>Supuesto clave:</b> Todas las camaras se asumen homogeneas (misma resolucion, bitrate, calidad JPEG). Si hay camaras heterogeneas, se modelan como eventos separados.
          </div>
        </section>

        {/* ====== SLIDE 3: Pipeline ====== */}
        <section data-section="pipeline" className="ds">
          <h2 className="ds-h2">Pipeline de Procesamiento</h2>
          <p className="ds-desc">Cada camara alimenta dos etapas de IA con buffers intermedios que acumulan datos antes de invocar los modelos.</p>
          <div className="ds-pipeline">
            {[
              ["Etapa 1","Captura","Frame cada f seg via RTSP"],
              ["Etapa 2","Buffer VLM","Acumula B_f frames"],
              ["Etapa 3","Observacion (VLM)","Describe cada frame"],
              ["Etapa 4","Buffer LLM","Acumula B_s stories"],
              ["Etapa 5","Decision (LLM)","Decide si el evento ocurrio"],
              ["Etapa 6","Alerta + Evidencia","Notificacion + clip + DB"],
            ].map(([num,name,detail])=>(
              <div className="ds-stage" key={name}><div className="ds-stage-num">{num}</div><div className="ds-stage-name">{name}</div><div className="ds-stage-detail">{detail}</div></div>
            ))}
          </div>
          <div className="ds-2col">
            <div className="ds-fblock">
              <div className="ds-flabel">Variables del Pipeline</div>
              <table className="ds-var-table"><tbody>
                <tr><td>{"\\(f\\)"}</td><td>Frame interval (segundos entre capturas)</td></tr>
                <tr><td>{"\\(B_f\\)"}</td><td>Frame batch size (frames por invocacion VLM)</td></tr>
                <tr><td>{"\\(B_s\\)"}</td><td>Stories batch size (stories por invocacion LLM)</td></tr>
                <tr><td>{"\\(N\\)"}</td><td>Total de camaras</td></tr>
                <tr><td>{"\\(T\\)"}</td><td>Horas de operacion por dia</td></tr>
              </tbody></table>
            </div>
            <div className="ds-fblock ds-fblock-green">
              <div className="ds-flabel ds-flabel-green">Frecuencia de Invocaciones</div>
              <div className="ds-math">{"\\[\\text{calls}_{\\text{vlm}} = \\frac{3600}{B_f \\cdot f} \\times B_f = \\frac{3600}{f}\\]"}</div>
              <div className="ds-math">{"\\[\\text{calls}_{\\text{llm}} = \\frac{3600}{f \\cdot B_s}\\]"}</div>
              <div className="ds-legend">
                <span>{"\\(\\text{calls}_{\\text{vlm}}\\)"}: Invocaciones VLM/hr/cam</span>
                <span>{"\\(\\text{calls}_{\\text{llm}}\\)"}: Invocaciones LLM/hr/cam</span>
                <span>{"\\(3600\\)"}: Segundos por hora</span>
              </div>
            </div>
          </div>
          <div className="ds-info"><b>Supuesto:</b> Cada frame genera exactamente una "story". El VLM se invoca con \(B_f\) frames a la vez. El LLM recibe \(B_s\) stories y produce una decision.</div>
        </section>

        {/* ====== SLIDE 4: GPU ====== */}
        <section data-section="gpu" className="ds">
          <h2 className="ds-h2">Capacidad y Limites del GPU</h2>
          <p className="ds-desc">El GPU es el recurso critico. La calculadora valida si el modelo puede sostener la carga de \(N\) camaras al frame interval configurado.</p>
          <div className="ds-fblock ds-fblock-orange">
            <div className="ds-flabel ds-flabel-orange">Requests por segundo requeridos</div>
            <div className="ds-math">{"\\[R_{\\text{vlm}} = \\frac{N}{f} \\qquad\\qquad R_{\\text{llm}} = \\frac{N}{f \\cdot B_s}\\]"}</div>
            <div className="ds-legend">
              <span>{"\\(R_{\\text{vlm}}\\)"}: Requests VLM/s</span>
              <span>{"\\(R_{\\text{llm}}\\)"}: Requests LLM/s</span>
              <span>{"\\(N\\)"}: Camaras</span>
              <span>{"\\(f\\)"}: Frame interval (s)</span>
              <span>{"\\(B_s\\)"}: Stories batch</span>
            </div>
          </div>
          <div className="ds-fblock">
            <div className="ds-flabel">Maximo de camaras soportadas por un GPU</div>
            <div className="ds-math">{"\\[\\text{tok/s/cam} = \\frac{115 \\times \\text{pg}}{f} + \\frac{60 \\times \\text{pg}}{f \\cdot B_s}\\]"}</div>
            <div className="ds-math ds-math-hl">{"\\[\\boxed{N_{\\max} = \\frac{\\Theta_{\\text{gpu}}}{\\text{tok/s/cam}}}\\]"}</div>
            <div className="ds-legend">
              <span>{"\\(\\text{tok/s/cam}\\)"}: Demanda de tokens output/s por camara</span>
              <span>{"\\(\\text{pg}\\)"}: Prompt groups ({"\\(\\lceil M / \\text{epp} \\rceil\\)"})</span>
              <span>{"\\(\\Theta_{\\text{gpu}}\\)"}: Throughput GPU (tok/s)</span>
              <span>{"\\(115\\)"}: Tokens output VLM/req</span>
              <span>{"\\(60\\)"}: Tokens output LLM/req</span>
            </div>
          </div>
          <div className="ds-info ds-info-warn">
            <b>Umbrales de alerta:</b><br/>
            <span className="ds-tag ds-tag-green">OK</span> {"< 85%"} — margen saludable &nbsp;
            <span className="ds-tag ds-tag-orange">Warning</span> 85–100% — sin margen &nbsp;
            <span className="ds-tag ds-tag-red">Error</span> {"> 100%"} — GPU insuficiente
          </div>
          <div className="ds-info"><b>Supuestos:</b> VLM genera ~115 tokens output/req (descripcion). LLM genera ~60 tokens (decision JSON). VLM y LLM comparten el mismo GPU, por lo que sus demandas de tokens se <b>suman</b> (no se toma el minimo).</div>
        </section>

        {/* ====== SLIDE 5: Tokens ====== */}
        <section data-section="tokens" className="ds">
          <h2 className="ds-h2">Calculo de Tokens</h2>
          <p className="ds-desc">Los tokens son la unidad de trabajo del GPU y la base del costeo cloud.</p>
          <div className="ds-2col">
            <div>
              <div className="ds-fblock">
                <div className="ds-flabel">Tokens VLM / hora / camara</div>
                <div className="ds-math">{"\\[\\mathcal{T}_{\\text{vlm}} = \\frac{3600}{f}\\;\\bigl(\\underbrace{\\tau_{\\text{img}}}_{550} + \\underbrace{25}_{\\text{prompt}} + \\underbrace{\\min(\\text{epp}, M) \\cdot 3}_{\\text{event ctx}} + \\underbrace{\\tau_{\\text{out}}^{\\text{vlm}}}_{115}\\bigr)\\]"}</div>
                <div className="ds-legend">
                  <span>{"\\(\\mathcal{T}_{\\text{vlm}}\\)"}: Tokens VLM totales/hr/cam</span>
                  <span>{"\\(3600/f\\)"}: Frames capturados/hr</span>
                  <span>{"\\(\\tau_{\\text{img}}\\)"}: Tokens de imagen (=550 @720p)</span>
                  <span>{"\\(25\\)"}: Tokens system prompt</span>
                  <span>{"\\(\\min(\\text{epp}, M) \\cdot 3\\)"}: Tokens de contexto de eventos (epp=12, M=total eventos)</span>
                  <span>{"\\(\\tau_{\\text{out}}^{\\text{vlm}}\\)"}: Tokens output (=115)</span>
                </div>
                <p className="ds-fnote">= 3600 req/hr × 693 tok/req = 2,494,800 tok/hr (con f=1s, 1 evento)</p>
              </div>
              <div className="ds-fblock ds-fblock-green">
                <div className="ds-flabel ds-flabel-green">Tokens LLM / hora / camara</div>
                <div className="ds-math">{"\\[\\mathcal{T}_{\\text{llm}} = \\frac{3600}{f \\cdot B_s}\\;\\bigl(\\underbrace{B_s \\cdot 110}_{\\text{stories}} + \\underbrace{175}_{\\text{instr}} + \\underbrace{\\tau_{\\text{out}}^{\\text{llm}}}_{60}\\bigr)\\]"}</div>
                <div className="ds-legend">
                  <span>{"\\(\\mathcal{T}_{\\text{llm}}\\)"}: Tokens LLM totales/hr/cam</span>
                  <span>{"\\(B_s \\cdot 110\\)"}: Tokens de stories en prompt</span>
                  <span>{"\\(175\\)"}: Tokens instrucciones + schema</span>
                  <span>{"\\(\\tau_{\\text{out}}^{\\text{llm}}\\)"}: Tokens output JSON (=60)</span>
                </div>
                <p className="ds-fnote">= 720 req/hr × 725 tok/req = 522,000 tok/hr (con f=1s, B_s=5)</p>
              </div>
            </div>
            <div>
              <h3 className="ds-h3">Ejemplo con valores default</h3>
              <p className="ds-desc" style={{fontSize:13}}>{"\\(f=1\\text{s},\\; B_f=10,\\; B_s=5,\\)"} Qwen3-VL-8B @ 720p</p>
              <div className="ds-metrics">
                <div className="ds-metric"><span className="ds-metric-val">2.48M</span><span className="ds-metric-lbl">Tok VLM/hr/cam</span></div>
                <div className="ds-metric"><span className="ds-metric-val">522K</span><span className="ds-metric-lbl">Tok LLM/hr/cam</span></div>
              </div>
              <h3 className="ds-h3" style={{marginTop:20}}>Composicion tokens VLM (por request)</h3>
              <table className="ds-table"><thead><tr><th>Componente</th><th>Tokens</th><th>%</th></tr></thead>
              <tbody>
                <tr><td>Imagen (720p) {"\\(\\tau_{\\text{img}}\\)"}</td><td><code>550</code></td><td>79.4%</td></tr>
                <tr><td>System prompt</td><td><code>25</code></td><td>3.6%</td></tr>
                <tr><td>Event context (1 evento)</td><td><code>3</code></td><td>0.4%</td></tr>
                <tr><td>Output {"\\(\\tau_{\\text{out}}^{\\text{vlm}}\\)"}</td><td><code>115</code></td><td>16.6%</td></tr>
                <tr><td><b>Total por request</b></td><td><b><code>693</code></b></td><td>100%</td></tr>
              </tbody></table>
            </div>
          </div>
        </section>

        {/* ====== SLIDE 6: Storage ====== */}
        <section data-section="storage" className="ds">
          <h2 className="ds-h2">Dimensionamiento de Storage</h2>
          <p className="ds-desc">Tres tipos de almacenamiento con distintos patrones de crecimiento.</p>
          <div className="ds-cards">
            <div className="ds-card">
              <h4>MediaMTX (Rolling)</h4>
              <p>Grabacion circular. Tamano fijo.</p>
              <div className="ds-math">{"\\[S_{\\text{mtx}} = \\frac{N \\cdot \\beta \\cdot r_{\\min} \\cdot 60}{8} \\;\\text{[MB]}\\]"}</div>
              <div className="ds-legend-sm">
                <span>{"\\(S_{\\text{mtx}}\\)"}: Storage rolling</span> · <span>{"\\(N\\)"}: Camaras</span> · <span>{"\\(\\beta\\)"}: Bitrate (Mbps)</span> · <span>{"\\(r_{\\min}\\)"}: Retencion (min)</span>
              </div>
            </div>
            <div className="ds-card">
              <h4>MinIO (Evidencia)</h4>
              <p>Clips de eventos. Crece linealmente.</p>
              <div className="ds-math">{"\\[S_{\\text{minio}} = N \\cdot E_{\\text{rate}} \\cdot T \\cdot 365 \\cdot Y \\cdot \\underbrace{\\left(\\frac{(t_{\\text{pre}} + t_{\\text{post}}) \\cdot \\beta}{8} + 0.05\\right)}_{\\text{clip (MB)}} \\;\\text{[MB]}\\]"}</div>
              <div className="ds-legend-sm">
                <span>{"\\(E_{\\text{rate}}\\)"}: Eventos/hr/cam</span> · <span>{"\\(T\\)"}: Hrs/dia</span> · <span>{"\\(Y\\)"}: Anios</span> · <span>{"\\(t_{\\text{pre/post}}\\)"}: Segundos pre/post evento</span> · <span>{"\\(\\beta\\)"}: Bitrate (Mbps)</span>
              </div>
            </div>
            <div className="ds-card">
              <h4>PostgreSQL (Metadata)</h4>
              <p>Registros de detecciones.</p>
              <div className="ds-math">{"\\[S_{\\text{pg}} = N \\cdot E_{\\text{rate}} \\cdot T \\cdot 365 \\cdot Y \\cdot 9.4 \\;\\text{[KB]}\\]"}</div>
              <div className="ds-legend-sm">
                <span>{"\\(S_{\\text{pg}}\\)"}: Storage DB</span> · <span>{"\\(9.4\\)"}: KB por registro</span>
              </div>
            </div>
          </div>
          <div className="ds-info">
            <b>Supuestos:</b> Clip de evidencia: derivado de pre+post seconds y bitrate. Default: (3+3) × 2.5 / 8 + 0.05 = <b>1.93 MB</b>. Registro PostgreSQL: <b>9.4 KB</b> (JSON + indices). MediaMTX es constante (rolling), los otros crecen con \(Y\).
          </div>
        </section>

        {/* ====== SLIDE 7: Computo ====== */}
        <section data-section="compute" className="ds">
          <h2 className="ds-h2">Requerimientos de Computo</h2>
          <p className="ds-desc">CPU y RAM por componente, dimensionados segun \(N\) y la configuracion del pipeline.</p>
          <table className="ds-table"><thead><tr><th>Componente</th><th>CPU (cores)</th><th>RAM</th><th>Notas</th></tr></thead>
          <tbody>
            <tr><td><b>Engine</b></td><td>{"\\(\\max(2, \\lceil N/8 \\rceil)\\)"}</td><td>Ver formula</td><td>\(N\) hilos + asyncio</td></tr>
            <tr><td><b>BFF (API)</b></td><td>{"\\(\\max(1, \\lceil N/16 \\rceil)\\)"}</td><td>256–512 MB</td><td>REST + SSE</td></tr>
            <tr><td><b>Web (nginx)</b></td><td>{"\\(0.1\\)"}</td><td>64 MB</td><td>Estatico</td></tr>
            <tr><td><b>PostgreSQL</b></td><td>{"\\(\\max(1, \\lceil N/16 \\rceil)\\)"}</td><td>256–512 MB</td><td>Queries</td></tr>
            <tr><td><b>NATS</b></td><td>{"\\(0.5\\)"}</td><td>256 MB</td><td>Message broker</td></tr>
            <tr><td><b>MinIO</b></td><td>{"\\(0.5\\)"}</td><td>512 MB</td><td>Object storage</td></tr>
            <tr><td><b>MediaMTX</b></td><td>{"\\(\\max(1, \\lceil N/8 \\rceil)\\)"}</td><td>{"\\(N \\times 16 + 128\\) MB"}</td><td>Re-streaming</td></tr>
            <tr><td><b>vLLM</b></td><td>2–4</td><td>VRAM modelo</td><td>Inference (GPU)</td></tr>
          </tbody></table>
          <div className="ds-fblock" style={{marginTop:16}}>
            <div className="ds-flabel">RAM del Engine — desglose de buffers</div>
            <div className="ds-math">{"\\[\\text{RAM}_{\\text{engine}} = \\frac{N \\cdot \\Big(\\underbrace{\\text{fbMax} \\cdot S_f}_{\\text{frame buf}} + \\underbrace{20 \\cdot (S_f + 0.5\\,\\text{KB})}_{\\text{stories buf}} + \\underbrace{\\tfrac{30}{f} \\cdot S_f}_{\\text{recent frames}}\\Big)}{1024} + 200 \\;\\text{[MB]}\\]"}</div>
            <div className="ds-legend">
              <span>{"\\(\\text{RAM}_{\\text{engine}}\\)"}: RAM total del engine (MB)</span>
              <span>{"\\(\\text{fbMax}\\)"}: frameBufferMaxSize — capacidad del buffer (default 10), NO {"\\(B_f\\)"} (trigger del batch)</span>
              <span>{"\\(20 \\cdot (S_f + 0.5)\\)"}: Stories buffer (frame representativo + metadata por story, ADR-005)</span>
              <span>{"\\(\\frac{30}{f} \\cdot S_f\\)"}: Recent frames (buffer 30s para clips)</span>
              <span>{"\\(S_f\\)"}: Tamano frame JPEG (KB)</span>
              <span>{"\\(200\\)"}: Overhead base del proceso (MB)</span>
            </div>
          </div>
        </section>

        {/* ====== SLIDE 8: Red ====== */}
        <section data-section="network" className="ds">
          <h2 className="ds-h2">Ancho de Banda</h2>
          <p className="ds-desc">El bandwidth depende del ingreso de streams RTSP y el egreso hacia viewers.</p>
          <div className="ds-fblock ds-fblock-green">
            <div className="ds-flabel ds-flabel-green">Bandwidth Total</div>
            <div className="ds-math">{"\\[\\text{BW}_{\\text{total}} = \\underbrace{N \\cdot \\beta \\cdot 2}_{\\text{ingreso RTSP}} + \\underbrace{V \\cdot \\beta}_{\\text{egreso viewers}} \\quad\\text{[Mbps]}\\]"}</div>
            <div className="ds-legend">
              <span>{"\\(\\text{BW}_{\\text{total}}\\)"}: Ancho de banda total (Mbps)</span>
              <span>{"\\(\\beta\\)"}: Bitrate por camara (Mbps)</span>
              <span>{"\\(\\times 2\\)"}: Ingreso + proxy interno (cam→MediaMTX + MediaMTX→engine)</span>
              <span>{"\\(V\\)"}: Viewers simultaneos</span>
              <span>Viewers usan bitrate real de la camara (sin transcodificacion)</span>
            </div>
          </div>
          <div className="ds-2col">
            <div className="ds-info"><b>Bitrates tipicos:</b><br/>640×480: 1.0–1.5 Mbps<br/>1280×720: 2.0–3.0 Mbps<br/>1920×1080: 4.0–6.0 Mbps<br/><br/>Default: <b>2.5 Mbps</b></div>
            <div className="ds-info ds-info-warn"><b>Alerta:</b> Si {"\\(\\text{BW} > 1000\\)"} Mbps → requiere <b>10GbE</b>.<br/><br/>Ejemplo: {"\\(40 \\times 2.5 \\times 2 + 2 \\times 2.5 = \\mathbf{205}\\)"} Mbps → 1GbE suficiente</div>
          </div>
        </section>

        {/* ====== SLIDE 9: Latencia ====== */}
        <section data-section="latency" className="ds">
          <h2 className="ds-h2">Modelo de Latencia</h2>
          <p className="ds-desc">Latencia end-to-end desde el evento hasta la alerta.</p>
          <div className="ds-fblock ds-fblock-orange">
            <div className="ds-flabel ds-flabel-orange">Latencia de deteccion end-to-end</div>
            <div className="ds-math">{"\\[\\text{vlmBatches} = \\max\\!\\left(1,\\; \\left\\lceil \\frac{B_s}{B_f} \\right\\rceil\\right)\\]"}</div>
            <div className="ds-math">{"\\[\\text{vlmBatchTime} = \\underbrace{B_f \\cdot f}_{\\text{acumul. frames}} + \\underbrace{\\text{pg} \\cdot B_f \\cdot T_{\\text{vlm}}}_{\\text{proc. VLM}}\\]"}</div>
            <div className="ds-math ds-math-hl">{"\\[\\boxed{\\mathcal{L} = \\text{vlmBatches} \\times \\text{vlmBatchTime} + T_{\\text{llm}}}\\]"}</div>
            <div className="ds-legend">
              <span>{"\\(\\mathcal{L}\\)"}: Latencia total (s)</span>
              <span>{"\\(\\text{vlmBatches}\\)"}: Batches VLM necesarios para acumular {"\\(B_s\\)"} stories</span>
              <span>{"\\(\\text{pg}\\)"}: Prompt groups (multiplica procesamiento VLM)</span>
              <span>{"\\(T_{\\text{vlm}}, T_{\\text{llm}}\\)"}: Latencia media por request (s)</span>
            </div>
          </div>
          <table className="ds-table" style={{marginTop:16}}><thead><tr><th>Componente</th><th>Calculo</th><th>Tiempo</th></tr></thead>
          <tbody>
            <tr><td>vlmBatches</td><td>{"\\(\\max(1, \\lceil 3/5 \\rceil) = 1\\)"}</td><td>—</td></tr>
            <tr><td>Acumulacion frames</td><td>{"\\(B_f \\cdot f = 5 \\times 3\\)"}</td><td>15.0 s</td></tr>
            <tr><td>Procesamiento VLM</td><td>{"\\(1 \\times 5 \\times 2.3\\)"}</td><td>11.5 s</td></tr>
            <tr><td>vlmBatchTime</td><td>{"\\(15.0 + 11.5\\)"}</td><td>26.5 s</td></tr>
            <tr><td>Procesamiento LLM</td><td>{"\\(T_{\\text{llm}}\\)"}</td><td>2.3 s</td></tr>
            <tr><td><b>Total</b></td><td>{"\\(1 \\times 26.5 + 2.3\\)"}</td><td><b>~28.8 s</b></td></tr>
          </tbody></table>
          <div className="ds-info"><b>Supuesto:</b> {"\\(T_{\\text{vlm}} = 2.3\\)"}s y {"\\(T_{\\text{llm}} = 2.3\\)"}s son defaults basados en benchmarks de Qwen3-VL-8B en GB10 Blackwell. Ejemplo con defaults: {"\\(f{=}3, B_f{=}5, B_s{=}3, \\text{pg}{=}1\\)"}.</div>
        </section>

        {/* ====== SLIDE 10: Urgencia ====== */}
        <section data-section="urgency" className="ds">
          <h2 className="ds-h2">Niveles de Urgencia</h2>
          <p className="ds-desc">Cada evento define un nivel de urgencia que pre-configura los parametros del pipeline.</p>
          <table className="ds-table"><thead><tr><th>Urgencia</th><th>{"\\(f\\)"}</th><th>{"\\(B_f\\)"}</th><th>{"\\(B_s\\)"}</th><th>Latencia {"\\(\\mathcal{L}\\)"}</th><th>Carga GPU</th></tr></thead>
          <tbody>
            <tr><td><span className="ds-tag ds-tag-red">Critica</span></td><td>1.0 s</td><td>1</td><td>1</td><td>&lt; 10 s</td><td><b>5×</b></td></tr>
            <tr><td><span className="ds-tag ds-tag-orange">Alta</span></td><td>2.0 s</td><td>3</td><td>2</td><td>&lt; 20 s</td><td><b>2.5×</b></td></tr>
            <tr><td><span className="ds-tag ds-tag-blue">Media</span></td><td>3.0 s</td><td>5</td><td>3</td><td>&lt; 45 s</td><td><b>1.5×</b></td></tr>
            <tr><td><span className="ds-tag ds-tag-green">Baja</span></td><td>5.0 s</td><td>10</td><td>5</td><td>&lt; 90 s</td><td><b>1×</b></td></tr>
          </tbody></table>
          <div className="ds-info ds-info-ok"><b>Tradeoff:</b> Carga GPU escala como {"\\(1/f\\)"}. Urgencia "Critica" genera <b>5×</b> mas requests/s que "Baja", reduciendo {"\\(N_{\\max}\\)"} dramaticamente.</div>
          <div className="ds-2col" style={{marginTop:16}}>
            <div className="ds-card" style={{textAlign:"center"}}><h4>Urgencia Critica</h4><p style={{fontSize:11}}>{"\\(f{=}1,\\; B_f{=}1,\\; B_s{=}1\\)"}</p><div className="ds-big-num ds-big-red">~0.3 cams</div><p style={{fontSize:11,opacity:.6}}>{"\\(N_{\\max}\\)"} en 1× GX10 @ 50 tok/s (requiere ~4 GX10)</p></div>
            <div className="ds-card" style={{textAlign:"center"}}><h4>Urgencia Baja</h4><p style={{fontSize:11}}>{"\\(f{=}5,\\; B_f{=}10,\\; B_s{=}5\\)"}</p><div className="ds-big-num ds-big-green">~2.0 cams</div><p style={{fontSize:11,opacity:.6}}>{"\\(N_{\\max}\\)"} en 1× GX10 @ 50 tok/s</p></div>
          </div>
        </section>

        {/* ====== SLIDE 11: Frames ====== */}
        <section data-section="frames" className="ds">
          <h2 className="ds-h2">Tabla de Tamano de Frame {"\\(S_f\\)"}</h2>
          <p className="ds-desc">Lookup table segun resolucion y calidad JPEG. Base para RAM y storage.</p>
          <table className="ds-table"><thead><tr><th>Resolucion</th><th>Q50</th><th>Q60</th><th>Q70</th><th>Q80</th><th>Q85</th><th>Q90</th><th>Q95</th></tr></thead>
          <tbody>
            <tr><td><b>640×480</b></td><td>35</td><td>42</td><td>55</td><td>68</td><td>80</td><td>100</td><td>140 KB</td></tr>
            <tr><td><b>1280×720</b></td><td>100</td><td>120</td><td>155</td><td>190</td><td><b>225</b></td><td>280</td><td>400 KB</td></tr>
            <tr><td><b>1920×1080</b></td><td>200</td><td>240</td><td>310</td><td>380</td><td>450</td><td>560</td><td>800 KB</td></tr>
          </tbody></table>
          <div className="ds-info"><b>Default:</b> {"\\(S_f = 225\\)"}  KB (1280×720 @ Q85). Promedios empiricos de escenas de vigilancia.</div>
          <h3 className="ds-h3" style={{marginTop:20}}>Tokens de imagen {"\\(\\tau_{\\text{img}}\\)"} por resolucion</h3>
          <table className="ds-table"><thead><tr><th>Modelo</th><th>640×480</th><th>1280×720</th><th>1920×1080</th></tr></thead>
          <tbody>
            <tr><td><b>Qwen3-VL-8B</b></td><td>~350</td><td><b>550</b></td><td>~900</td></tr>
            <tr><td><b>Qwen2.5-VL-7B</b></td><td>~320</td><td><b>500</b></td><td>~850</td></tr>
            <tr><td><b>LLaVA-1.6-13B</b></td><td>~400</td><td><b>600</b></td><td>~1000</td></tr>
          </tbody></table>
        </section>

        {/* ====== SLIDE 12: Hardware ====== */}
        <section data-section="hardware" className="ds">
          <h2 className="ds-h2">Hardware de Referencia</h2>
          <p className="ds-desc">ASUS Ascent GX10 con NVIDIA Grace Blackwell como hardware de referencia.</p>
          <div className="ds-2col">
            <div className="ds-card">
              <h4>ASUS Ascent GX10</h4>
              <table className="ds-table" style={{marginTop:8}}><tbody>
                <tr><td><b>CPU</b></td><td>NVIDIA Grace (10 cores ARM Neoverse V2)</td></tr>
                <tr><td><b>GPU</b></td><td>NVIDIA Blackwell B (GB10 Superchip)</td></tr>
                <tr><td><b>Memoria</b></td><td>128 GB LPDDR5x unificada</td></tr>
                <tr><td><b>Storage</b></td><td>2 TB PCIe Gen5 NVMe</td></tr>
                <tr><td><b>Red</b></td><td>1× 10GbE + 1× 1GbE + WiFi 7</td></tr>
                <tr><td><b>TDP</b></td><td>~100 W</td></tr>
                <tr><td><b>{"\\(\\Theta_{\\text{gpu}}\\)"}</b></td><td>~40–50 tok/s (Qwen3-VL-8B)*</td></tr>
                <tr><td><b>Precio</b></td><td>~$3,299 USD</td></tr>
              </tbody></table>
            </div>
            <div>
              <h3 className="ds-h3">Modelos de IA soportados</h3>
              <table className="ds-table"><thead><tr><th>Modelo</th><th>Tipo</th><th>{"\\(\\Theta\\)"} A10G</th><th>{"\\(\\Theta\\)"} GB10*</th><th>VRAM</th></tr></thead>
              <tbody>
                <tr><td><b>Qwen3-VL-8B</b></td><td>VLM+LLM</td><td>25</td><td>50</td><td>18 GB</td></tr>
                <tr><td><b>Qwen2.5-VL-7B</b></td><td>VLM+LLM</td><td>28</td><td>55</td><td>16 GB</td></tr>
                <tr><td><b>LLaVA-1.6-13B</b></td><td>VLM</td><td>—</td><td>35</td><td>28 GB</td></tr>
                <tr><td><b>Llama-3.1-8B</b></td><td>LLM only</td><td>50</td><td>90</td><td>18 GB</td></tr>
              </tbody></table>
              <p style={{fontSize:11,opacity:.5,marginTop:4}}>* Valores estimados para GB10 — pendientes de validacion.</p>
              <div className="ds-info" style={{marginTop:12}}><b>Memoria unificada:</b> 128 GB compartidos CPU+GPU. Si el modelo usa 16 GB VRAM, quedan 112 GB para buffers.</div>
            </div>
          </div>
        </section>

        {/* ====== SLIDE 13: Costos ====== */}
        <section data-section="costs" className="ds">
          <h2 className="ds-h2">Modelo de Costos</h2>
          <p className="ds-desc">CAPEX (inversion inicial) vs OPEX (costos recurrentes) → TCO.</p>
          <div className="ds-2col">
            <div>
              <h3 className="ds-h3">CAPEX</h3>
              <ul className="ds-list"><li>Appliance / servidor</li><li>Almacenamiento adicional (NAS)</li><li>Networking (switches, PoE)</li><li>Otros (UPS, rack, cableado)</li><li>Instalacion (ingenieria)</li></ul>
              <div className="ds-fblock" style={{marginTop:12}}>
                <div className="ds-flabel">Instalacion</div>
                <div className="ds-math">{"\\[C_{\\text{inst}} = h_{\\text{ing}} \\times p_{\\text{hora}}\\]"}</div>
                <div className="ds-legend"><span>{"\\(h_{\\text{ing}}\\)"}: Horas de ingenieria</span><span>{"\\(p_{\\text{hora}}\\)"}: Tarifa/hora (USD)</span></div>
              </div>
            </div>
            <div>
              <h3 className="ds-h3">OPEX (mensual)</h3>
              <ul className="ds-list"><li>Energia electrica</li><li>Conectividad</li><li>Licencia Argos</li><li>Licencias terceros</li><li>Soporte hardware</li></ul>
              <div className="ds-fblock ds-fblock-green" style={{marginTop:12}}>
                <div className="ds-flabel ds-flabel-green">Energia Mensual</div>
                <div className="ds-math">{"\\[C_{\\text{energ}} = \\frac{W_{\\text{total}} \\times h_{\\text{dia}} \\times 30}{1000} \\times \\text{PUE} \\times p_{\\text{kWh}}\\]"}</div>
                <div className="ds-legend">
                  <span>{"\\(W_{\\text{total}}\\)"}: Consumo (W)</span>
                  <span>{"\\(h_{\\text{dia}}\\)"}: Hrs/dia</span>
                  <span>PUE: Power Usage Effectiveness (=1.2)</span>
                  <span>{"\\(p_{\\text{kWh}}\\)"}: Precio/kWh</span>
                </div>
              </div>
            </div>
          </div>
          <div className="ds-fblock ds-fblock-orange" style={{marginTop:16}}>
            <div className="ds-flabel ds-flabel-orange">TCO — Costo Total de Propiedad</div>
            <div className="ds-math ds-math-hl">{"\\[\\boxed{\\text{TCO}(Y) = \\text{CAPEX} + \\text{OPEX}_{\\text{mes}} \\times 12 \\times Y}\\]"}</div>
            <div className="ds-legend">
              <span>{"\\(\\text{TCO}(Y)\\)"}: Costo total a Y anios</span>
              <span>CAPEX: Inversion inicial</span>
              <span>{"\\(\\text{OPEX}_{\\text{mes}}\\)"}: Costos mensuales</span>
              <span>{"\\(Y\\)"}: Horizonte (anios)</span>
            </div>
          </div>
        </section>

        {/* ====== SLIDE 14: Cloud ====== */}
        <section data-section="cloud" className="ds">
          <h2 className="ds-h2">Metricas Derivadas y Comparativa Cloud</h2>
          <p className="ds-desc">KPIs de costo y comparacion con APIs cloud para justificar inversion on-premise.</p>
          <div className="ds-cards">
            <div className="ds-card" style={{textAlign:"center"}}>
              <h4>Costo / Camara / Mes</h4>
              <div className="ds-math">{"\\[\\frac{\\text{OPEX}}{N} + \\frac{\\text{CAPEX}}{M \\cdot N}\\]"}</div>
              <div className="ds-legend-sm"><span>{"\\(M\\)"}: Horizonte (meses)</span></div>
            </div>
            <div className="ds-card" style={{textAlign:"center"}}>
              <h4>Costo / Evento</h4>
              <div className="ds-math">{"\\[\\frac{\\text{OPEX} + \\frac{\\text{CAPEX}}{M}}{N \\cdot E_{\\text{rate}} \\cdot T \\cdot 30}\\]"}</div>
            </div>
            <div className="ds-card" style={{textAlign:"center"}}>
              <h4>Break-even vs Cloud</h4>
              <div className="ds-math">{"\\[t_{\\text{be}} = \\frac{\\text{CAPEX}}{C_{\\text{cloud}}^{\\text{mes}} - \\text{OPEX}}\\]"}</div>
              <div className="ds-legend-sm"><span>{"\\(t_{\\text{be}}\\)"}: Meses hasta recuperar inversion</span></div>
            </div>
          </div>
          <h3 className="ds-h3" style={{marginTop:20}}>Precios de referencia cloud</h3>
          <table className="ds-table"><thead><tr><th>Modelo Cloud</th><th>Input $/MTok</th><th>Output $/MTok</th></tr></thead>
          <tbody>
            <tr><td><b>GPT-4o</b></td><td>$2.50</td><td>$10.00</td></tr>
            <tr><td><b>GPT-4o-mini</b></td><td>$0.15</td><td>$0.60</td></tr>
            <tr><td><b>Claude Sonnet 4</b></td><td>$3.00</td><td>$15.00</td></tr>
            <tr><td><b>Claude Haiku 4</b></td><td>$0.80</td><td>$4.00</td></tr>
          </tbody></table>
          <div className="ds-fblock ds-fblock-pink" style={{marginTop:16}}>
            <div className="ds-flabel ds-flabel-pink">Costo Cloud Mensual Estimado</div>
            <div className="ds-math">{"\\[C_{\\text{cloud}}^{\\text{mes}} = \\bigl(\\mathcal{T}_{\\text{vlm}} + \\mathcal{T}_{\\text{llm}}\\bigr) \\times N \\times T \\times 30 \\times p_{\\text{tok}}\\]"}</div>
            <div className="ds-legend">
              <span>{"\\(C_{\\text{cloud}}^{\\text{mes}}\\)"}: Costo cloud mensual (USD)</span>
              <span>{"\\(\\mathcal{T}_{\\text{vlm/llm}}\\)"}: Tokens/hr/cam</span>
              <span>{"\\(p_{\\text{tok}}\\)"}: Precio por token</span>
            </div>
            <p className="ds-fnote">Con defaults (10 cams, 24h): GPT-4o ~$54,000/mes vs Self-hosted ~$562/mes. <b>Break-even {"<"} 1 mes.</b></p>
          </div>
        </section>

        {/* ====== SLIDE 15: Validacion ====== */}
        <section data-section="validation" className="ds">
          <h2 className="ds-h2">Sistema de Validacion y Alertas</h2>
          <p className="ds-desc">Validacion en tiempo real: requerimientos calculados vs hardware declarado.</p>
          <table className="ds-table"><thead><tr><th>Condicion</th><th>Nivel</th><th>Accion</th></tr></thead>
          <tbody>
            <tr><td>{"\\(N/N_{\\max} > 100\\%\\)"}</td><td><span className="ds-tag ds-tag-red">Error</span></td><td>GPU insuficiente. Pipeline acumula retraso.</td></tr>
            <tr><td>{"\\(N/N_{\\max} > 85\\%\\)"}</td><td><span className="ds-tag ds-tag-orange">Warning</span></td><td>Sin margen para picos.</td></tr>
            <tr><td>{"\\(\\text{VRAM}_{\\text{modelo}} > \\text{VRAM}_{\\text{GPU}}\\)"}</td><td><span className="ds-tag ds-tag-red">Error</span></td><td>Modelo no cabe en GPU.</td></tr>
            <tr><td>{"\\(\\sum \\text{RAM} > \\text{RAM}_{\\text{hw}}\\)"}</td><td><span className="ds-tag ds-tag-red">Error</span></td><td>Memoria insuficiente.</td></tr>
            <tr><td>{"\\(\\mathcal{L} > 60\\)"}s</td><td><span className="ds-tag ds-tag-orange">Warning</span></td><td>Latencia alta. Reducir batch sizes.</td></tr>
            <tr><td>{"\\(S_{\\text{minio}}^{3y} > 2\\)"} TB</td><td><span className="ds-tag ds-tag-orange">Warning</span></td><td>Evidencia excede disco.</td></tr>
            <tr><td>{"\\(N > 32 \\wedge f < 2\\)"}</td><td><span className="ds-tag ds-tag-blue">Info</span></td><td>Considerar multiples appliances.</td></tr>
            <tr><td>{"\\(\\text{BW} > 1000\\)"} Mbps</td><td><span className="ds-tag ds-tag-orange">Warning</span></td><td>Requiere 10GbE.</td></tr>
          </tbody></table>
          <div className="ds-info ds-info-ok"><b>Semaforo visual:</b> Cada recurso muestra <span className="ds-tag ds-tag-green">OK</span> / <span className="ds-tag ds-tag-orange">Warning</span> / <span className="ds-tag ds-tag-red">Error</span> comparando requerimiento vs hardware.</div>
        </section>

        {/* ====== SLIDE 16: Resumen ====== */}
        <section data-section="summary" className="ds">
          <h2 className="ds-h2">Resumen de Formulas</h2>
          <p className="ds-desc">Referencia rapida del motor de calculo.</p>
          <table className="ds-table"><thead><tr><th>Dimension</th><th>Formula</th><th>Unidad</th></tr></thead>
          <tbody>
            <tr><td><b>Tokens VLM/hr/cam</b></td><td>{"\\(\\frac{3600}{f}(\\tau_{\\text{img}} + 25 + \\min(\\text{epp},M){\\cdot}3 + \\tau_{\\text{out}}^{\\text{vlm}})\\)"}</td><td>tokens</td></tr>
            <tr><td><b>Tokens LLM/hr/cam</b></td><td>{"\\(\\frac{3600}{f \\cdot B_s}(B_s \\cdot 110 + 175 + \\tau_{\\text{out}}^{\\text{llm}})\\)"}</td><td>tokens</td></tr>
            <tr><td><b>Engine CPU</b></td><td>{"\\(\\max(2, \\lceil N/8 \\rceil)\\)"}</td><td>cores</td></tr>
            <tr><td><b>Engine RAM</b></td><td>{"\\(\\frac{N(\\text{fbMax}{\\cdot}S_f + 20(S_f{+}0.5) + \\frac{30}{f}S_f)}{1024} + 200\\)"}</td><td>MB</td></tr>
            <tr><td><b>MediaMTX Storage</b></td><td>{"\\(\\frac{N \\cdot \\beta \\cdot r_{\\min} \\cdot 60}{8}\\)"}</td><td>MB</td></tr>
            <tr><td><b>MediaMTX RAM</b></td><td>{"\\(N \\times 16 + 128\\)"}</td><td>MB</td></tr>
            <tr><td><b>MinIO Storage</b></td><td>{"\\(N \\cdot E_{\\text{rate}} \\cdot T \\cdot 365 \\cdot Y \\cdot \\frac{(t_{\\text{pre}}{+}t_{\\text{post}})\\beta}{8}\\)"}</td><td>MB</td></tr>
            <tr><td><b>PostgreSQL Storage</b></td><td>{"\\(N \\cdot E_{\\text{rate}} \\cdot T \\cdot 365 \\cdot Y \\cdot 9.4\\)"}</td><td>KB</td></tr>
            <tr><td><b>Bandwidth</b></td><td>{"\\(N \\cdot \\beta \\cdot 2 + V \\cdot \\beta\\)"}</td><td>Mbps</td></tr>
            <tr><td><b>Max Camaras GPU</b></td><td>{"\\(\\frac{\\Theta}{\\frac{115 \\cdot \\text{pg}}{f} + \\frac{60 \\cdot \\text{pg}}{f \\cdot B_s}}\\)"}</td><td>camaras</td></tr>
            <tr><td><b>Latencia</b></td><td>{"\\(\\lceil B_s/B_f \\rceil \\cdot (B_f f + \\text{pg} \\cdot B_f T_{\\text{vlm}}) + T_{\\text{llm}}\\)"}</td><td>s</td></tr>
            <tr><td><b>Energia/mes</b></td><td>{"\\(\\frac{W \\cdot h \\cdot 30}{1000} \\cdot \\text{PUE} \\cdot p_{\\text{kWh}}\\)"}</td><td>USD</td></tr>
            <tr><td><b>Costo Cloud/mes</b></td><td>{"\\((\\mathcal{T}_{\\text{vlm}} + \\mathcal{T}_{\\text{llm}}) \\cdot N \\cdot T \\cdot 30 \\cdot p_{\\text{tok}}\\)"}</td><td>USD</td></tr>
            <tr><td><b>Break-even</b></td><td>{"\\(\\frac{\\text{CAPEX}}{C_{\\text{cloud}}^{\\text{mes}} - \\text{OPEX}}\\)"}</td><td>meses</td></tr>
          </tbody></table>

          <h3 className="ds-h3" style={{marginTop:24}}>Glosario de Variables</h3>
          <table className="ds-table" style={{maxWidth:800}}><tbody>
            <tr><td>{"\\(N\\)"}</td><td>Total de camaras</td><td>{"\\(f\\)"}</td><td>Frame interval (s)</td></tr>
            <tr><td>{"\\(B_f\\)"}</td><td>Frame batch size</td><td>{"\\(B_s\\)"}</td><td>Stories batch size</td></tr>
            <tr><td>{"\\(T\\)"}</td><td>Horas operacion/dia</td><td>{"\\(Y\\)"}</td><td>Horizonte (anios)</td></tr>
            <tr><td>{"\\(E_{\\text{rate}}\\)"}</td><td>Eventos/hr/cam</td><td>{"\\(S_f\\)"}</td><td>Tamano frame (KB)</td></tr>
            <tr><td>{"\\(\\tau_{\\text{img}}\\)"}</td><td>Tokens por imagen</td><td>{"\\(\\tau_{\\text{out}}\\)"}</td><td>Tokens output/req</td></tr>
            <tr><td>{"\\(\\Theta\\)"}</td><td>GPU throughput (tok/s)</td><td>{"\\(\\beta\\)"}</td><td>Bitrate camara (Mbps)</td></tr>
            <tr><td>{"\\(T_{\\text{vlm}}\\)"}</td><td>Latencia VLM (s)</td><td>{"\\(T_{\\text{llm}}\\)"}</td><td>Latencia LLM (s)</td></tr>
            <tr><td>{"\\(V\\)"}</td><td>Viewers simultaneos</td><td>PUE</td><td>Power Usage Effectiveness</td></tr>
          </tbody></table>
        </section>

      </div>
    </div>
  );
}

/* ── Scoped CSS ──────────────────────────────────────────────────── */
const CSS = `
.docs-root {
  --ds-bg: hsl(223, 43%, 12%);
  --ds-surface: hsl(223, 35%, 16%);
  --ds-surface-hover: hsl(223, 32%, 20%);
  --ds-border: hsl(223, 25%, 22%);
  --ds-text: #f1f5f9;
  --ds-text2: #94a3b8;
  --ds-muted: #64748b;
  --ds-blue: #3b82f6;
  --ds-cyan: #06b6d4;
  --ds-green: #10b981;
  --ds-orange: #f59e0b;
  --ds-red: #ef4444;
  --ds-pink: #ec4899;
  --ds-purple: #8b5cf6;

  background: var(--ds-bg);
  border-radius: 12px;
  padding: 0 0 2rem;
  color: var(--ds-text);
  font-family: 'Inter', -apple-system, sans-serif;
  line-height: 1.6;
}

/* MathJax in dark mode */
.docs-root mjx-container svg { color: var(--ds-text) !important; }

/* Sections */
.ds { padding: 2.5rem 2rem; border-bottom: 1px solid var(--ds-border); }
.ds:last-child { border-bottom: none; }

/* Hero */
.ds-hero { text-align: center; padding: 4rem 2rem; }
.ds-hero-title {
  font-size: clamp(1.8rem, 4vw, 3rem); font-weight: 900;
  letter-spacing: -0.03em; line-height: 1.15;
  background: linear-gradient(135deg, #f1f5f9, #94a3b8);
  -webkit-background-clip: text; background-clip: text;
  -webkit-text-fill-color: transparent;
  margin-bottom: 1rem;
}
.ds-hero-sub { font-size: 1.05rem; color: var(--ds-text2); max-width: 650px; margin: 0 auto; line-height: 1.7; }
.ds-badge {
  display: inline-block; margin-bottom: 1.5rem;
  padding: 0.4rem 1.2rem; border-radius: 100px;
  font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em;
  background: linear-gradient(135deg, var(--ds-blue), var(--ds-purple)); color: white;
}

/* Headings */
.ds-h2 { font-size: 1.6rem; font-weight: 800; margin-bottom: 0.4rem; letter-spacing: -0.02em; color: var(--ds-text); }
.ds-h3 { font-size: 0.95rem; font-weight: 700; color: var(--ds-text); margin-bottom: 0.5rem; }
.ds-desc { color: var(--ds-text2); font-size: 0.9rem; margin-bottom: 1.25rem; max-width: 680px; line-height: 1.7; }

/* Flow */
.ds-flow { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; justify-content: center; margin: 1.5rem 0; }
.ds-flow-step {
  background: var(--ds-surface); border: 1px solid var(--ds-border); border-radius: 10px;
  padding: 0.6rem 1rem; font-size: 0.78rem; font-weight: 600; text-align: center; min-width: 120px;
}
.ds-flow-hl { border-color: var(--ds-blue); background: rgba(59,130,246,0.1); }
.ds-flow-arrow { color: var(--ds-blue); font-size: 1rem; font-weight: 700; }

/* Cards */
.ds-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; margin-top: 1rem; }
.ds-card {
  background: var(--ds-surface); border: 1px solid var(--ds-border); border-radius: 12px;
  padding: 1.25rem; transition: background 0.2s, transform 0.2s;
}
.ds-card:hover { background: var(--ds-surface-hover); transform: translateY(-1px); }
.ds-card h4 { font-size: 0.88rem; font-weight: 700; margin-bottom: 0.4rem; color: var(--ds-text); }
.ds-card p { font-size: 0.8rem; color: var(--ds-text2); line-height: 1.5; }

/* Formula blocks */
.ds-fblock {
  background: var(--ds-surface); border: 1px solid var(--ds-border); border-radius: 10px;
  padding: 1.25rem 1.25rem 1.25rem 1.75rem; margin: 0.75rem 0;
  position: relative; overflow: hidden;
}
.ds-fblock::before {
  content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px;
  background: linear-gradient(135deg, var(--ds-blue), var(--ds-purple));
}
.ds-fblock-green::before { background: linear-gradient(135deg, var(--ds-cyan), var(--ds-green)); }
.ds-fblock-orange::before { background: linear-gradient(135deg, var(--ds-orange), var(--ds-red)); }
.ds-fblock-pink::before { background: linear-gradient(135deg, var(--ds-pink), var(--ds-purple)); }

.ds-flabel {
  font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.1em;
  color: var(--ds-blue); font-weight: 700; margin-bottom: 0.5rem;
}
.ds-flabel-green { color: var(--ds-green); }
.ds-flabel-orange { color: var(--ds-orange); }
.ds-flabel-pink { color: var(--ds-pink); }

.ds-math { padding: 0.3rem 0; overflow-x: auto; }
.ds-math mjx-container { font-size: 110% !important; }
.ds-math-hl { background: rgba(59,130,246,0.06); border-radius: 6px; padding: 0.6rem; margin-top: 0.4rem; }

.ds-fnote { font-size: 0.75rem; color: var(--ds-muted); margin-top: 0.5rem; font-style: italic; line-height: 1.5; }

/* Legends */
.ds-legend {
  margin-top: 0.6rem; padding-top: 0.6rem; border-top: 1px solid rgba(255,255,255,0.06);
  display: flex; flex-wrap: wrap; gap: 0.15rem 1.2rem;
  font-size: 0.68rem; color: var(--ds-muted); line-height: 1.8;
}
.ds-legend span { white-space: nowrap; }

.ds-legend-sm { font-size: 0.65rem; color: var(--ds-muted); margin-top: 0.4rem; line-height: 1.7; }

/* Variable table */
.ds-var-table { width: 100%; }
.ds-var-table td { border: none; padding: 0.25rem 0.5rem; font-size: 0.82rem; color: var(--ds-text2); }
.ds-var-table td:first-child { color: var(--ds-cyan); width: 40px; }

/* Tables */
.ds-table {
  width: 100%; border-collapse: collapse; font-size: 0.78rem;
  border: 1px solid var(--ds-border); border-radius: 10px; overflow: hidden;
}
.ds-table thead { background: rgba(59,130,246,0.08); }
.ds-table th {
  text-align: left; padding: 0.6rem 0.8rem; font-weight: 600;
  color: var(--ds-blue); font-size: 0.68rem; text-transform: uppercase;
  letter-spacing: 0.05em; border-bottom: 1px solid var(--ds-border); white-space: nowrap;
}
.ds-table td {
  padding: 0.5rem 0.8rem; border-bottom: 1px solid rgba(255,255,255,0.04);
  color: var(--ds-text2); vertical-align: middle;
}
.ds-table tr:last-child td { border-bottom: none; }
.ds-table tr:hover td { background: rgba(59,130,246,0.03); }
.ds-table code {
  font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 0.75rem;
  color: var(--ds-cyan); background: rgba(6,182,212,0.1);
  padding: 0.1em 0.35em; border-radius: 3px;
}
.ds-table b { color: var(--ds-text); }

/* Info boxes */
.ds-info {
  background: rgba(59,130,246,0.07); border: 1px solid rgba(59,130,246,0.18);
  border-radius: 10px; padding: 1rem; margin: 0.75rem 0;
  font-size: 0.82rem; color: var(--ds-text2); line-height: 1.7;
}
.ds-info b { color: var(--ds-text); }
.ds-info-warn { background: rgba(245,158,11,0.07); border-color: rgba(245,158,11,0.18); }
.ds-info-ok { background: rgba(16,185,129,0.07); border-color: rgba(16,185,129,0.18); }

/* Tags */
.ds-tag {
  display: inline-block; font-size: 0.6rem; font-weight: 600;
  padding: 0.15em 0.5em; border-radius: 3px; text-transform: uppercase; letter-spacing: 0.04em;
}
.ds-tag-green { background: rgba(16,185,129,0.15); color: var(--ds-green); }
.ds-tag-orange { background: rgba(245,158,11,0.15); color: var(--ds-orange); }
.ds-tag-red { background: rgba(239,68,68,0.15); color: var(--ds-red); }
.ds-tag-blue { background: rgba(59,130,246,0.15); color: var(--ds-blue); }

/* Layouts */
.ds-2col { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; margin: 0.75rem 0; }
@media (max-width: 768px) { .ds-2col { grid-template-columns: 1fr; } }

/* Pipeline stages */
.ds-pipeline { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.6rem; margin: 1rem 0; }
.ds-stage {
  background: var(--ds-surface); border: 1px solid var(--ds-border);
  border-radius: 10px; padding: 0.75rem; text-align: center;
}
.ds-stage-num { font-size: 0.55rem; font-weight: 700; color: var(--ds-blue); text-transform: uppercase; letter-spacing: 0.1em; }
.ds-stage-name { font-size: 0.8rem; font-weight: 700; margin: 0.2rem 0; color: var(--ds-text); }
.ds-stage-detail { font-size: 0.65rem; color: var(--ds-muted); }

/* Metrics */
.ds-metrics { display: flex; gap: 0.75rem; flex-wrap: wrap; margin: 1rem 0; }
.ds-metric {
  display: flex; flex-direction: column; align-items: center;
  background: var(--ds-surface); border: 1px solid var(--ds-border);
  border-radius: 10px; padding: 0.75rem 1.25rem;
}
.ds-metric-val {
  font-size: 1.5rem; font-weight: 800;
  background: linear-gradient(135deg, var(--ds-blue), var(--ds-purple));
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
}
.ds-metric-lbl { font-size: 0.6rem; color: var(--ds-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-top: 0.15rem; }

/* Big numbers */
.ds-big-num { font-size: 1.8rem; font-weight: 800; margin: 0.3rem 0; }
.ds-big-red { color: var(--ds-red); }
.ds-big-green { color: var(--ds-green); }

/* Lists */
.ds-list { list-style: none; margin: 0.5rem 0; padding: 0; }
.ds-list li {
  padding: 0.3rem 0 0.3rem 1.2rem; position: relative;
  font-size: 0.82rem; color: var(--ds-text2);
}
.ds-list li::before {
  content: ''; position: absolute; left: 0; top: 0.7rem;
  width: 6px; height: 6px; border-radius: 50%; background: var(--ds-blue);
}
`;
