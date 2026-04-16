import { useState, useMemo, useCallback } from "react";
import type { ProjectState } from "./types";
import { DEFAULT_STATE } from "./defaults";
import { calculateInfra, calculateCosts } from "./calculations";
import { generateXlsx } from "./generateXlsx";
import Tab1 from "./Tab1";
import Tab2 from "./Tab2";
import Tab3 from "./Tab3";

export default function App() {
  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(1);
  const [state, setState] = useState<ProjectState>(DEFAULT_STATE);

  const infra = useMemo(() => calculateInfra(state), [state]);
  const costs = useMemo(() => calculateCosts(state, infra), [state, infra]);

  const patch = (partial: Partial<ProjectState>) =>
    setState((prev) => ({ ...prev, ...partial }));

  const [exporting, setExporting] = useState(false);
  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      await generateXlsx(state, infra, costs);
    } finally {
      setExporting(false);
    }
  }, [state, infra, costs]);

  const tabBtn = (n: 1 | 2 | 3, label: string) => (
    <button
      onClick={() => setActiveTab(n)}
      className="px-6 py-3 text-sm font-medium border-b-2 transition-colors"
      style={
        activeTab === n
          ? { borderColor: "var(--color-primary)", color: "var(--color-primary)" }
          : { borderColor: "transparent", color: "var(--color-text-muted)" }
      }
    >
      {label}
    </button>
  );

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--color-bg)" }}>
      {/* Header */}
      <header
        className="px-6 py-4 flex items-center justify-between"
        style={{ background: "var(--color-header)", color: "white" }}
      >
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="Alquimia" className="h-8 w-8" />
          <div className="flex items-baseline gap-2">
            <h1 className="text-lg font-bold tracking-tight">Alquimia Vision</h1>
            <span className="text-sm font-light" style={{ opacity: 0.6 }}>
              Calculator
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {state.general.projectName && (
            <span className="text-sm" style={{ opacity: 0.5 }}>
              {state.general.client} — {state.general.projectName}
            </span>
          )}
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all"
            style={{
              background: exporting ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.15)",
              color: "white",
              border: "1px solid rgba(255,255,255,0.25)",
              cursor: exporting ? "wait" : "pointer",
            }}
            onMouseEnter={(e) => { if (!exporting) e.currentTarget.style.background = "rgba(255,255,255,0.25)"; }}
            onMouseLeave={(e) => { if (!exporting) e.currentTarget.style.background = "rgba(255,255,255,0.15)"; }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {exporting ? "Generando..." : "Generar XLSX"}
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="sticky top-0 z-10" style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-border)" }}>
        <div className="max-w-[1400px] mx-auto flex">
          {tabBtn(1, "1. Calculo de Infraestructura")}
          {tabBtn(2, "2. Costos y Hardware")}
          {tabBtn(3, "3. Documentacion")}
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 max-w-[1400px] mx-auto w-full p-6">
        {activeTab === 1 ? (
          <Tab1 state={state} patch={patch} infra={infra} />
        ) : activeTab === 2 ? (
          <Tab2 state={state} patch={patch} infra={infra} costs={costs} />
        ) : (
          <Tab3 />
        )}
      </main>
    </div>
  );
}
