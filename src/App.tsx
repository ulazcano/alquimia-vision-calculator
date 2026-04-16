import { useState, useMemo } from "react";
import type { ProjectState } from "./types";
import { DEFAULT_STATE } from "./defaults";
import { calculateInfra, calculateCosts } from "./calculations";
import Tab1 from "./Tab1";
import Tab2 from "./Tab2";

export default function App() {
  const [activeTab, setActiveTab] = useState<1 | 2>(1);
  const [state, setState] = useState<ProjectState>(DEFAULT_STATE);

  const infra = useMemo(() => calculateInfra(state), [state]);
  const costs = useMemo(() => calculateCosts(state, infra), [state, infra]);

  const patch = (partial: Partial<ProjectState>) =>
    setState((prev) => ({ ...prev, ...partial }));

  const tabBtn = (n: 1 | 2, label: string) => (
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
        {state.general.projectName && (
          <span className="text-sm" style={{ opacity: 0.5 }}>
            {state.general.client} — {state.general.projectName}
          </span>
        )}
      </header>

      {/* Tabs */}
      <div className="sticky top-0 z-10" style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-border)" }}>
        <div className="max-w-[1400px] mx-auto flex">
          {tabBtn(1, "1. Calculo de Infraestructura")}
          {tabBtn(2, "2. Costos y Hardware")}
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 max-w-[1400px] mx-auto w-full p-6">
        {activeTab === 1 ? (
          <Tab1 state={state} patch={patch} infra={infra} />
        ) : (
          <Tab2 state={state} patch={patch} infra={infra} costs={costs} />
        )}
      </main>
    </div>
  );
}
