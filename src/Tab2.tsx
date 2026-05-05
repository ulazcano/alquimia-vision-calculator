import type {
  ProjectState,
  InfraRequirements,
  CostBreakdown,
  HardwareItem,
  ExtraItem,
} from "./types";
import { calculateCloudCost } from "./calculations";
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
  fmtUsd,
  fmtGb,
} from "./ui";

interface Props {
  state: ProjectState;
  patch: (partial: Partial<ProjectState>) => void;
  infra: InfraRequirements;
  costs: CostBreakdown;
}

// ---------------------------------------------------------------------------
// Tab2 Component
// ---------------------------------------------------------------------------
export default function Tab2({ state, patch, infra, costs }: Props) {
  const { hardware, extras, opex, cloudPricing } = state;

  // --- helpers for updating nested state ---
  const patchHardware = (id: string, field: keyof HardwareItem, value: unknown) => {
    patch({
      hardware: hardware.map((h) => (h.id === id ? { ...h, [field]: value } : h)),
    });
  };

  const addHardware = () => {
    patch({
      hardware: [
        ...hardware,
        {
          id: crypto.randomUUID(),
          name: "",
          cpuCores: 0,
          gpuName: "",
          gpuVram: 0,
          gpuOutputTokS: 0,
          ramGb: 0,
          unifiedMemory: false,
          storageGb: 0,
          tdpWatts: 0,
          priceUsd: 0,
          quantity: 1,
        },
      ],
    });
  };

  const removeHardware = (id: string) => {
    patch({ hardware: hardware.filter((h) => h.id !== id) });
  };

  const patchExtra = (id: string, field: keyof ExtraItem, value: unknown) => {
    patch({
      extras: extras.map((e) => (e.id === id ? { ...e, [field]: value } : e)),
    });
  };

  const addExtra = () => {
    patch({
      extras: [
        ...extras,
        {
          id: crypto.randomUUID(),
          name: "",
          category: "Other",
          priceUsd: 0,
          quantity: 1,
          watts: 0,
        },
      ],
    });
  };

  const removeExtra = (id: string) => {
    patch({ extras: extras.filter((e) => e.id !== id) });
  };

  const patchOpex = (field: keyof typeof opex, value: number) => {
    patch({ opex: { ...opex, [field]: value } });
  };

  const patchCloudPricing = (idx: number, field: string, value: unknown) => {
    const updated = cloudPricing.map((cp, i) => (i === idx ? { ...cp, [field]: value } : cp));
    patch({ cloudPricing: updated });
  };

  // --- aggregations for validation ---
  const totalHwCores = hardware.reduce((s, h) => s + h.cpuCores * h.quantity, 0);
  const totalHwRam = hardware.reduce((s, h) => s + h.ramGb * h.quantity, 0);
  const totalHwStorage = hardware.reduce((s, h) => s + h.storageGb * h.quantity, 0);
  const totalHwVram = hardware.reduce(
    (s, h) => s + (h.unifiedMemory ? h.ramGb : h.gpuVram) * h.quantity,
    0,
  );

  // --- energy calcs ---
  const totalWatts = costs.totalWatts;
  const kwhMonth = (totalWatts * opex.operatingHoursPerDay * 30) / 1000 * opex.pue;
  const energyCostMonth = kwhMonth * opex.electricityCostKwh;

  // --- self-hosted monthly (amortised over 36 months) ---
  const selfHostedMonthly = costs.opexTotalMonth + costs.capexTotal / 36;

  // --- cloud costs for comparison ---
  const cloudRows = cloudPricing.map((cp) => {
    const monthlyCost = calculateCloudCost(infra, state.general, cp.inputPerMTok, cp.outputPerMTok);
    return { ...cp, monthlyCost };
  });
  const cheapestCloud = Math.min(...cloudRows.map((r) => r.monthlyCost).filter((c) => c > 0));
  const breakEvenMonths =
    cheapestCloud > selfHostedMonthly && cheapestCloud > 0
      ? Math.ceil(costs.capexTotal / (cheapestCloud - costs.opexTotalMonth))
      : Infinity;

  // =========================================================================
  return (
    <div className="space-y-8">
      {/* ================================================================= */}
      {/* SECTION D: Hardware Catalog                                       */}
      {/* ================================================================= */}
      <section>
        <SectionHeader label="D. Hardware Catalog" />

        {/* D1 -- Appliance / Main Server */}
        <h3
          className="text-md font-medium mb-3"
          style={{ color: "var(--color-text-secondary)" }}
        >
          D1. Appliance / Main Server
        </h3>

        {/* Validation badges */}
        {(() => {
          const hasUnified = hardware.some((h) => h.unifiedMemory);
          const ramLabel = hasUnified
            ? `RAM (unified): ${fmt(totalHwRam)} / ${fmt(Math.ceil(infra.totalRamGb))} GB`
            : `RAM: ${fmt(totalHwRam)} / ${fmt(Math.ceil(infra.totalRamGb))} GB`;
          return (
            <div className="flex flex-wrap gap-3 mb-4">
              <Badge
                ok={totalHwCores >= infra.totalCpu}
                label={`CPU: ${fmt(totalHwCores)} / ${fmt(Math.ceil(infra.totalCpu))} cores`}
              />
              <Badge
                ok={totalHwRam >= infra.totalRamGb}
                label={ramLabel}
              />
              <Badge
                ok={totalHwStorage >= infra.totalStorageGb}
                label={`Storage: ${fmt(totalHwStorage)} / ${fmt(Math.ceil(infra.totalStorageGb))} GB`}
              />
              <Badge
                ok={totalHwVram >= infra.vllmVramGb}
                label={`GPU VRAM: ${fmt(totalHwVram)} / ${fmt(Math.ceil(infra.vllmVramGb))} GB`}
              />
            </div>
          );
        })()}

        {/* Hardware cards */}
        <div className="space-y-4">
          {hardware.map((hw) => (
            <div
              key={hw.id}
              className="card"
              style={{
                padding: "1rem",
                borderRadius: "0.5rem",
              }}
            >
              <div className="flex items-center justify-between mb-3">
                <Label text="Appliance Name" tip="Name of the hardware device (e.g. ASUS Ascent GX10)">
                  <TextInput
                    value={hw.name}
                    onChange={(v) => patchHardware(hw.id, "name", v)}
                    placeholder="Device name"
                    className="w-64"
                  />
                </Label>
                <button
                  onClick={() => removeHardware(hw.id)}
                  style={{ color: "var(--color-danger)" }}
                  className="text-xs hover:opacity-80"
                >
                  Remove
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                {/* CPU Cores */}
                <Label text="CPU Cores" tip="Available CPU cores. Used for engine, BFF, and infrastructure services. Range: 2-128">
                  <NumField
                    value={hw.cpuCores}
                    onChange={(v) => patchHardware(hw.id, "cpuCores", v)}
                    min={0}
                    max={128}
                    step={1}
                  />
                </Label>

                {/* GPU Name */}
                <Label text="GPU Name" tip="GPU model identifier (e.g. NVIDIA GB10 Grace Blackwell)">
                  <TextInput
                    value={hw.gpuName}
                    onChange={(v) => patchHardware(hw.id, "gpuName", v)}
                  />
                </Label>

                {/* GPU VRAM */}
                <Label text="GPU VRAM (GB)" tip="GPU video memory in GB. Must be >= model VRAM requirement. 128 for unified memory systems">
                  <NumField
                    value={hw.gpuVram}
                    onChange={(v) => patchHardware(hw.id, "gpuVram", v)}
                    min={0}
                    max={999999}
                    step={1}
                  />
                </Label>

                {/* GPU tok/s */}
                <Label text="GPU Output tok/s" tip="Estimated output tokens per second for the AI model. Critical for camera capacity calculation">
                  <NumField
                    value={hw.gpuOutputTokS}
                    onChange={(v) => patchHardware(hw.id, "gpuOutputTokS", v)}
                    min={0}
                    max={999999}
                    step={1}
                  />
                </Label>

                {/* RAM */}
                <Label text="RAM (GB)" tip="Total system RAM. For unified memory systems, shared with GPU. Default: 128 GB for GX10">
                  <NumField
                    value={hw.ramGb}
                    onChange={(v) => patchHardware(hw.id, "ramGb", v)}
                    min={0}
                    max={999999}
                    step={1}
                  />
                </Label>

                {/* Unified Memory */}
                <Label text="Unified Memory" tip="Check if CPU and GPU share the same memory pool (e.g. NVIDIA Grace Blackwell)">
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      checked={hw.unifiedMemory}
                      onChange={(e) => patchHardware(hw.id, "unifiedMemory", e.target.checked)}
                      className="rounded"
                      style={{ borderColor: "var(--color-border)" }}
                    />
                    <span className="text-sm" style={{ color: "var(--color-text-secondary)" }}>
                      Enabled
                    </span>
                  </div>
                </Label>

                {/* Storage */}
                <Label text="Storage (GB)" tip="Internal storage capacity. Must fit OS, apps, recordings, and evidence. Default: 2000 GB">
                  <NumField
                    value={hw.storageGb}
                    onChange={(v) => patchHardware(hw.id, "storageGb", v)}
                    min={0}
                    max={999999}
                    step={1}
                  />
                </Label>

                {/* TDP */}
                <Label text="TDP (Watts)" tip="Thermal Design Power - maximum power consumption. Used for energy cost calculation">
                  <NumField
                    value={hw.tdpWatts}
                    onChange={(v) => patchHardware(hw.id, "tdpWatts", v)}
                    min={0}
                    max={999999}
                    step={10}
                  />
                </Label>

                {/* Price */}
                <Label text="Price (USD)" tip="Purchase price per unit in US dollars">
                  <NumField
                    value={hw.priceUsd}
                    onChange={(v) => patchHardware(hw.id, "priceUsd", v)}
                    min={0}
                    max={999999}
                    step={0.01}
                    decimals={2}
                  />
                </Label>

                {/* Quantity */}
                <Label text="Quantity" tip="Number of identical units to deploy">
                  <NumField
                    value={hw.quantity}
                    onChange={(v) => patchHardware(hw.id, "quantity", Math.max(1, v))}
                    min={1}
                    max={999}
                    step={1}
                  />
                </Label>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={addHardware}
          className="mt-3 text-sm font-medium hover:opacity-80"
          style={{ color: "var(--color-primary)" }}
        >
          + Add Appliance
        </button>

        {/* D2 -- Additional Components */}
        <h3
          className="text-md font-medium mt-8 mb-3"
          style={{ color: "var(--color-text-secondary)" }}
        >
          D2. Additional Components
        </h3>

        {extras.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr
                  className="text-left text-xs"
                  style={{
                    color: "var(--color-text-secondary)",
                    borderBottom: "1px solid var(--color-border)",
                  }}
                >
                  <th className="pb-2 pr-3">Name</th>
                  <th className="pb-2 pr-3">Category</th>
                  <th className="pb-2 pr-3 text-right">Price (USD)</th>
                  <th className="pb-2 pr-3 text-right">Qty</th>
                  <th className="pb-2 pr-3 text-right">Watts</th>
                  <th className="pb-2 w-16"></th>
                </tr>
              </thead>
              <tbody>
                {extras.map((ex) => (
                  <tr
                    key={ex.id}
                    style={{ borderBottom: "1px solid var(--color-border)" }}
                  >
                    <td className="py-2 pr-3">
                      <TextInput
                        value={ex.name}
                        onChange={(v) => patchExtra(ex.id, "name", v)}
                        placeholder="Component name"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <Select
                        value={ex.category}
                        onChange={(v) => patchExtra(ex.id, "category", v)}
                        options={[
                          { value: "Storage", label: "Storage" },
                          { value: "Networking", label: "Networking" },
                          { value: "UPS", label: "UPS" },
                          { value: "Cabling", label: "Cabling" },
                          { value: "Other", label: "Other" },
                        ]}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <NumField
                        value={ex.priceUsd}
                        onChange={(v) => patchExtra(ex.id, "priceUsd", v)}
                        min={0}
                        step={0.01}
                        decimals={2}
                        className="w-24"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <NumField
                        value={ex.quantity}
                        onChange={(v) => patchExtra(ex.id, "quantity", Math.max(1, v))}
                        min={1}
                        max={999}
                        step={1}
                        className="w-16"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <NumField
                        value={ex.watts}
                        onChange={(v) => patchExtra(ex.id, "watts", v)}
                        min={0}
                        step={10}
                        className="w-20"
                      />
                    </td>
                    <td className="py-2 text-center">
                      <button
                        onClick={() => removeExtra(ex.id)}
                        style={{ color: "var(--color-danger)" }}
                        className="text-xs hover:opacity-80"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <button
          onClick={addExtra}
          className="mt-3 text-sm font-medium hover:opacity-80"
          style={{ color: "var(--color-primary)" }}
        >
          + Add Component
        </button>
      </section>

      {/* ================================================================= */}
      {/* SECTION E: Operational Costs                                      */}
      {/* ================================================================= */}
      <section>
        <SectionHeader label="E. Operational Costs" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* E1 -- Energy */}
          <div className="card" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <h3
              className="text-sm font-semibold mb-3"
              style={{ color: "var(--color-text-secondary)" }}
            >
              E1. Energy
            </h3>
            <div className="space-y-3">
              <Label text="Electricity $/kWh" tip="Local electricity tariff. US average: $0.10, EU average: $0.25. Range: 0.01-1.00">
                <NumField
                  value={opex.electricityCostKwh}
                  onChange={(v) => patchOpex("electricityCostKwh", v)}
                  min={0.01}
                  max={1.0}
                  step={0.01}
                  decimals={2}
                />
              </Label>
              <Label text="PUE" tip="Power Usage Effectiveness. 1.0 = perfect efficiency, 1.2 = typical small deployment, 1.5 = typical datacenter. Range: 1.0-2.0">
                <NumField
                  value={opex.pue}
                  onChange={(v) => patchOpex("pue", v)}
                  min={1.0}
                  max={2.0}
                  step={0.1}
                  decimals={1}
                />
              </Label>
              <Label text="Operating hours/day" tip="Hours per day the system is powered on. 24 = always-on. Range: 1-24">
                <NumField
                  value={opex.operatingHoursPerDay}
                  onChange={(v) => patchOpex("operatingHoursPerDay", v)}
                  min={1}
                  max={24}
                  step={1}
                />
              </Label>
              <div
                className="pt-2 mt-2 text-xs space-y-1"
                style={{
                  borderTop: "1px solid var(--color-border)",
                  color: "var(--color-text-secondary)",
                }}
              >
                <p>Total watts: <span className="font-medium">{fmt(totalWatts)} W</span></p>
                <p>kWh/month: <span className="font-medium">{fmt(Math.round(kwhMonth))}</span></p>
                <p>Energy cost/month: <span className="font-medium">{fmtUsd(energyCostMonth)}</span></p>
              </div>
            </div>
          </div>

          {/* E2 -- Connectivity */}
          <div className="card" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <h3
              className="text-sm font-semibold mb-3"
              style={{ color: "var(--color-text-secondary)" }}
            >
              E2. Connectivity
            </h3>
            <Label text="Internet cost/month" tip="Monthly internet service cost in USD. Needed for cloud connectivity and remote access">
              <NumField
                value={opex.internetCostMonth}
                onChange={(v) => patchOpex("internetCostMonth", v)}
                min={0}
                step={0.01}
                decimals={2}
              />
            </Label>
          </div>

          {/* E3 -- Support & Maintenance */}
          <div className="card" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <h3
              className="text-sm font-semibold mb-3"
              style={{ color: "var(--color-text-secondary)" }}
            >
              E3. Support & Maintenance
            </h3>
            <div className="space-y-3">
              <Label text="Support cost/month" tip="Monthly vendor or internal support contract cost in USD">
                <NumField
                  value={opex.supportCostMonth}
                  onChange={(v) => patchOpex("supportCostMonth", v)}
                  min={0}
                  step={0.01}
                  decimals={2}
                />
              </Label>
              <Label text="Engineering Hours" tip="One-time installation and configuration hours. Default: 40 hours">
                <NumField
                  value={opex.engineeringHours}
                  onChange={(v) => patchOpex("engineeringHours", v)}
                  min={0}
                  max={9999}
                  step={1}
                />
              </Label>
              <Label text="Engineering Rate" tip="Hourly rate for engineering services in USD. Default: $150/hr">
                <NumField
                  value={opex.engineeringRate}
                  onChange={(v) => patchOpex("engineeringRate", v)}
                  min={0}
                  step={0.01}
                  decimals={2}
                />
              </Label>
            </div>
          </div>

          {/* E4 -- Licensing */}
          <div className="card" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <h3
              className="text-sm font-semibold mb-3"
              style={{ color: "var(--color-text-secondary)" }}
            >
              E4. Licensing
            </h3>
            <div className="space-y-3">
              <Label text="License cost/month" tip="Monthly software license fee in USD for the main platform">
                <NumField
                  value={opex.licenseCostMonth}
                  onChange={(v) => patchOpex("licenseCostMonth", v)}
                  min={0}
                  step={0.01}
                  decimals={2}
                />
              </Label>
              <Label text="Third-party licenses/month" tip="Monthly cost for additional third-party software licenses in USD">
                <NumField
                  value={opex.thirdPartyLicensesMonth}
                  onChange={(v) => patchOpex("thirdPartyLicensesMonth", v)}
                  min={0}
                  step={0.01}
                  decimals={2}
                />
              </Label>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION F: Cost Results                                           */}
      {/* ================================================================= */}
      <section>
        <SectionHeader label="F. Cost Results" />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* F1 -- CAPEX Breakdown */}
          <div className="card" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <h3
              className="text-sm font-semibold mb-3"
              style={{ color: "var(--color-text-secondary)" }}
            >
              F1. CAPEX Breakdown
            </h3>
            <table className="w-full text-sm">
              <tbody>
                {hardware.map((hw) => (
                  <tr
                    key={hw.id}
                    style={{ borderBottom: "1px solid var(--color-border)" }}
                  >
                    <td className="py-1.5" style={{ color: "var(--color-text-secondary)" }}>
                      {hw.name || "Unnamed"} {hw.quantity > 1 ? `x${hw.quantity}` : ""}
                    </td>
                    <td className="py-1.5 text-right">
                      {fmtUsd(hw.priceUsd * hw.quantity)}
                    </td>
                  </tr>
                ))}
                {extras.map((ex) => (
                  <tr
                    key={ex.id}
                    style={{ borderBottom: "1px solid var(--color-border)" }}
                  >
                    <td className="py-1.5" style={{ color: "var(--color-text-secondary)" }}>
                      {ex.name || "Unnamed"} {ex.quantity > 1 ? `x${ex.quantity}` : ""}
                    </td>
                    <td className="py-1.5 text-right">
                      {fmtUsd(ex.priceUsd * ex.quantity)}
                    </td>
                  </tr>
                ))}
                <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <td className="py-1.5" style={{ color: "var(--color-text-secondary)" }}>
                    Engineering ({opex.engineeringHours}h x {fmtUsd(opex.engineeringRate)}/h)
                  </td>
                  <td className="py-1.5 text-right">
                    {fmtUsd(costs.capexEngineering)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-bold">Total CAPEX</td>
                  <td className="py-2 text-right font-bold">
                    {fmtUsd(costs.capexTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* F2 -- OPEX Monthly */}
          <div className="card" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <h3
              className="text-sm font-semibold mb-3"
              style={{ color: "var(--color-text-secondary)" }}
            >
              F2. OPEX Monthly
            </h3>
            <table className="w-full text-sm">
              <tbody>
                <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <td className="py-1.5" style={{ color: "var(--color-text-secondary)" }}>Energy</td>
                  <td className="py-1.5 text-right">
                    {fmtUsd(costs.opexEnergyMonth)}
                  </td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <td className="py-1.5" style={{ color: "var(--color-text-secondary)" }}>Internet</td>
                  <td className="py-1.5 text-right">
                    {fmtUsd(costs.opexInternetMonth)}
                  </td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <td className="py-1.5" style={{ color: "var(--color-text-secondary)" }}>Support</td>
                  <td className="py-1.5 text-right">
                    {fmtUsd(costs.opexSupportMonth)}
                  </td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <td className="py-1.5" style={{ color: "var(--color-text-secondary)" }}>License</td>
                  <td className="py-1.5 text-right">
                    {fmtUsd(costs.opexLicenseMonth)}
                  </td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <td className="py-1.5" style={{ color: "var(--color-text-secondary)" }}>Third-party</td>
                  <td className="py-1.5 text-right">
                    {fmtUsd(costs.opexThirdPartyMonth)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-bold">Total OPEX/month</td>
                  <td className="py-2 text-right font-bold">
                    {fmtUsd(costs.opexTotalMonth)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* F3 -- TCO Cards */}
        <h3
          className="text-sm font-semibold mt-6 mb-3"
          style={{ color: "var(--color-text-secondary)" }}
        >
          F3. Total Cost of Ownership
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "1 Year", months: 12, value: costs.tco1Year, highlight: false },
            { label: "3 Years", months: 36, value: costs.tco3Year, highlight: true },
            { label: "5 Years", months: 60, value: costs.tco5Year, highlight: false },
          ].map((item) => (
            <div
              key={item.label}
              className="card text-center"
              style={{
                padding: "1.25rem",
                borderRadius: "0.5rem",
                ...(item.highlight
                  ? { borderColor: "var(--color-primary)", borderWidth: 2 }
                  : {}),
              }}
            >
              <p className="text-xs mb-1" style={{ color: "var(--color-text-secondary)" }}>
                {item.label}
              </p>
              <p className="text-2xl font-bold">{fmtUsd(item.value)}</p>
              <div className="mt-2 text-xs space-y-0.5" style={{ color: "var(--color-text-secondary)", opacity: 0.7 }}>
                <p>CAPEX: {fmtUsd(costs.capexTotal)}</p>
                <p>OPEX: {fmtUsd(costs.opexTotalMonth * item.months)}</p>
              </div>
            </div>
          ))}
        </div>

        {/* F4 -- Derived Metrics */}
        <h3
          className="text-sm font-semibold mt-6 mb-3"
          style={{ color: "var(--color-text-secondary)" }}
        >
          F4. Derived Metrics
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card text-center" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <p className="text-xs mb-1" style={{ color: "var(--color-text-secondary)" }}>
              Cost / Camera / Month
            </p>
            <p className="text-xl font-bold">{fmtUsd(costs.costPerCameraMonth)}</p>
          </div>
          <div className="card text-center" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <p className="text-xs mb-1" style={{ color: "var(--color-text-secondary)" }}>
              Cost / Detected Event
            </p>
            <p className="text-xl font-bold">{fmtUsd(costs.costPerEvent)}</p>
          </div>
          <div className="card text-center" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <p className="text-xs mb-1" style={{ color: "var(--color-text-secondary)" }}>
              Total OPEX / Month
            </p>
            <p className="text-xl font-bold">{fmtUsd(costs.opexTotalMonth)}</p>
          </div>
          <div className="card text-center" style={{ padding: "1rem", borderRadius: "0.5rem" }}>
            <p className="text-xs mb-1" style={{ color: "var(--color-text-secondary)" }}>
              Break-even vs Cloud
            </p>
            <p className="text-xl font-bold">
              {breakEvenMonths === Infinity ? "N/A" : `${breakEvenMonths} months`}
            </p>
          </div>
        </div>

        {/* F5 -- Cloud Comparison */}
        <h3
          className="text-sm font-semibold mt-6 mb-3"
          style={{ color: "var(--color-text-secondary)" }}
        >
          F5. Cloud Comparison
        </h3>
        <div
          className="card overflow-x-auto"
          style={{ borderRadius: "0.5rem" }}
        >
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left text-xs"
                style={{
                  color: "var(--color-text-secondary)",
                  borderBottom: "1px solid var(--color-border)",
                  background: "var(--color-surface)",
                }}
              >
                <th className="px-4 py-2">Provider</th>
                <th className="px-4 py-2 text-right">
                  <span className="flex items-center justify-end gap-1">
                    Input $/MTok
                    <Tip text="Cloud provider cost per million input tokens. Editable for comparison" />
                  </span>
                </th>
                <th className="px-4 py-2 text-right">
                  <span className="flex items-center justify-end gap-1">
                    Output $/MTok
                    <Tip text="Cloud provider cost per million output tokens. Editable for comparison" />
                  </span>
                </th>
                <th className="px-4 py-2 text-right">Monthly Cost</th>
                <th className="px-4 py-2 text-right">vs Self-hosted</th>
              </tr>
            </thead>
            <tbody>
              {cloudRows.map((row, idx) => {
                const savings = row.monthlyCost > 0
                  ? ((row.monthlyCost - selfHostedMonthly) / row.monthlyCost) * 100
                  : 0;
                return (
                  <tr
                    key={idx}
                    style={{ borderBottom: "1px solid var(--color-border)" }}
                  >
                    <td className="px-4 py-2 font-medium">{row.name}</td>
                    <td className="px-4 py-2 text-right">
                      <NumField
                        value={row.inputPerMTok}
                        onChange={(v) => patchCloudPricing(idx, "inputPerMTok", v)}
                        min={0}
                        step={0.01}
                        decimals={2}
                        className="w-20"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <NumField
                        value={row.outputPerMTok}
                        onChange={(v) => patchCloudPricing(idx, "outputPerMTok", v)}
                        min={0}
                        step={0.01}
                        decimals={2}
                        className="w-20"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      {fmtUsd(row.monthlyCost)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {savings > 0 ? (
                        <span className="font-semibold" style={{ color: "var(--color-success)" }}>
                          {savings.toFixed(1)}% savings
                        </span>
                      ) : (
                        <span className="font-medium" style={{ color: "var(--color-danger)" }}>
                          {Math.abs(savings).toFixed(1)}% more expensive
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              <tr style={{ background: "var(--color-surface)" }}>
                <td className="px-4 py-2 font-bold">Self-hosted (3yr amortised)</td>
                <td className="px-4 py-2" colSpan={2}></td>
                <td className="px-4 py-2 text-right font-bold">
                  {fmtUsd(selfHostedMonthly)}
                </td>
                <td
                  className="px-4 py-2 text-right text-xs"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  baseline
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
