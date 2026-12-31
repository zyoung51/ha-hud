import * as Icons from "lucide-react";

function formatPower(entity, fallbackUnit = "W") {
  if (!entity || entity.state === undefined || entity.state === "unknown" || entity.state === "unavailable") {
    return { val: "--", unit: fallbackUnit, num: 0, watts: 0 };
  }
  const raw = parseFloat(entity.state);
  const origUnit = (entity.attributes?.unit_of_measurement || fallbackUnit).trim();
  if (Number.isNaN(raw)) {
    return { val: entity.state, unit: "", num: 0, watts: 0 };
  }

  const lower = origUnit.toLowerCase();
  const isWatts = lower === "w" || lower === "kw" || lower === "mw";
  let watts = raw;
  if (lower === "kw") watts = raw * 1000;
  else if (lower === "mw") watts = raw * 1000000;

  if (isWatts) {
    const absW = Math.abs(watts);
    if (absW >= 1000000) {
      return { val: (watts / 1000000).toFixed(2).replace(/\.?0+$/, ""), unit: "MW", num: raw, watts };
    }
    if (absW >= 1000) {
      return { val: (watts / 1000).toFixed(2).replace(/\.?0+$/, ""), unit: "kW", num: raw, watts };
    }
    return { val: Math.round(watts).toString(), unit: "W", num: raw, watts };
  }

  const formatted = Math.abs(raw) >= 100 ? Math.round(raw).toString() : raw.toFixed(1).replace(/\.0$/, "");
  return { val: formatted, unit: origUnit, num: raw, watts: raw };
}

export default function EnergyFlowWidget({ tile, entities, spanStyle }) {
  const home = formatPower(entities?.[tile.homeEntity], "W");
  const input = formatPower(entities?.[tile.inputEntity], "W");
  const output = formatPower(entities?.[tile.outputEntity], "W");
  const solar = tile.solarEntity ? formatPower(entities?.[tile.solarEntity], "W") : null;
  const batteryPower = tile.batteryPowerEntity ? formatPower(entities?.[tile.batteryPowerEntity], "W") : null;
  const batteryLevelEntity = tile.batteryLevelEntity ? entities?.[tile.batteryLevelEntity] : null;
  const batteryPct = batteryLevelEntity ? Math.round(parseFloat(batteryLevelEntity.state) || 0) : null;

  const hasSolar = Boolean(solar);
  const hasBattery = batteryPct !== null || Boolean(batteryPower);

  const inputActive = Math.abs(input.watts) > 5;
  const solarActive = solar ? solar.watts > 5 : false;
  const outputActive = Math.abs(output.watts) > 5;
  const battWatts = batteryPower ? batteryPower.watts : 0;
  const battActive = Math.abs(battWatts) > 5;
  const battDischarging = battWatts < -5;

  return (
    <div
      style={spanStyle}
      className="p-4 rounded-2xl bg-[#18201d] border border-emerald-950/80 flex flex-col justify-between min-h-64 relative overflow-hidden select-none"
    >
      <style>{`
        @keyframes flowForward {
          to { stroke-dashoffset: -16; }
        }
        @keyframes flowReverse {
          to { stroke-dashoffset: 16; }
        }
        .energy-flow-fwd {
          stroke-dasharray: 4 4;
          animation: flowForward 0.9s linear infinite;
        }
        .energy-flow-rev {
          stroke-dasharray: 4 4;
          animation: flowReverse 0.9s linear infinite;
        }
      `}</style>

      {/* Animated SVG Flow Lines Layer */}
      <svg
        viewBox="0 0 300 220"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none z-0"
      >
        {/* Grid / Input (Left) -> Home (Right) */}
        <path
          d="M 105 110 L 205 110"
          fill="none"
          stroke={inputActive ? "#38bdf8" : "#334155"}
          strokeWidth={inputActive ? "2.5" : "1.5"}
          strokeOpacity={inputActive ? "0.85" : "0.45"}
          className={inputActive ? "energy-flow-fwd" : ""}
        />

        {/* Home (Right) -> Output (Bottom Center) */}
        <path
          d="M 235 152 Q 235 190 175 190"
          fill="none"
          stroke={outputActive ? "#34d399" : "#334155"}
          strokeWidth={outputActive ? "2.5" : "1.5"}
          strokeOpacity={outputActive ? "0.85" : "0.45"}
          className={outputActive ? "energy-flow-fwd" : ""}
        />

        {/* Solar (Top Right) -> Home (Right) */}
        {hasSolar && (
          <path
            d="M 248 44 L 248 74"
            fill="none"
            stroke={solarActive ? "#fbbf24" : "#334155"}
            strokeWidth={solarActive ? "2.5" : "1.5"}
            strokeOpacity={solarActive ? "0.9" : "0.45"}
            className={solarActive ? "energy-flow-fwd" : ""}
          />
        )}

        {/* Battery (Bottom Left) <-> Home (Right) */}
        {hasBattery && (
          <path
            d="M 85 176 Q 155 150 212 132"
            fill="none"
            stroke={battActive ? (battDischarging ? "#34d399" : "#60a5fa") : "#334155"}
            strokeWidth={battActive ? "2.5" : "1.5"}
            strokeOpacity={battActive ? "0.85" : "0.45"}
            className={battActive ? (battDischarging ? "energy-flow-fwd" : "energy-flow-rev") : ""}
          />
        )}
      </svg>

      {/* Top Row: Title + Optional Solar Badge */}
      <div className="flex items-start justify-between w-full z-10">
        <span className="text-xs font-medium text-neutral-400 tracking-wide">
          {tile.name || "Energy"}
        </span>

        {hasSolar && (
          <div className="flex items-center gap-2 bg-neutral-900/90 border border-amber-400/30 rounded-xl px-2.5 py-1 shadow">
            <Icons.Sun className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="leading-tight">
              <div className="text-xs font-bold text-amber-200">
                {solar.val} <span className="text-[10px] font-normal">{solar.unit}</span>
              </div>
              <div className="text-[10px] text-amber-400/80">{tile.solarLabel || "Solar"}</div>
            </div>
          </div>
        )}
      </div>

      {/* Center Row: Input (Left) & Home House Badge (Right) */}
      <div className="flex items-center justify-between gap-2 my-auto py-3 z-10">
        <div className="flex items-center gap-2.5 bg-[#18201d]/90 pr-1.5 rounded-xl">
          <div className="text-right">
            <div className="text-base font-bold text-neutral-100 leading-tight">
              {input.val} <span className="text-xs font-normal text-neutral-300">{input.unit}</span>
            </div>
            <div className="text-xs text-neutral-400">{tile.inputLabel || "Input"}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-neutral-700/90 border border-neutral-600/70 flex items-center justify-center text-neutral-200 shrink-0 shadow">
            <Icons.Zap className="w-4 h-4 fill-current" />
          </div>
        </div>

        <div className="relative flex flex-col items-center justify-center w-28 h-24 shrink-0">
          <svg
            viewBox="0 0 120 104"
            className="absolute inset-0 w-full h-full drop-shadow-md"
            preserveAspectRatio="none"
          >
            <path
              d="M60 4 L114 38 L114 94 Q114 100 108 100 L12 100 Q6 100 6 94 L6 38 Z"
              fill="#e5e7eb"
            />
          </svg>
          <div className="relative z-10 text-center pt-4 px-2">
            <div className="text-lg font-extrabold text-neutral-900 leading-tight">
              {home.val}
              <span className="text-xs font-semibold ml-0.5">{home.unit}</span>
            </div>
            <div className="text-xs font-medium text-neutral-600">{tile.homeLabel || "Home"}</div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Optional Battery (Left) + Output (Center/Right) */}
      <div className="flex items-center justify-between gap-2 pt-1 z-10">
        {hasBattery ? (
          <div className="flex items-center gap-2 bg-neutral-900/90 border border-emerald-400/30 rounded-xl px-2.5 py-1.5 shadow">
            <Icons.BatteryCharging className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="leading-tight">
              <div className="text-xs font-bold text-emerald-200">
                {batteryPct !== null ? `${batteryPct}%` : ""}
                {batteryPct !== null && batteryPower ? " • " : ""}
                {batteryPower ? `${batteryPower.val}${batteryPower.unit}` : ""}
              </div>
              <div className="text-[10px] text-emerald-400/80">{tile.batteryLabel || "Battery"}</div>
            </div>
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2.5 mx-auto bg-[#18201d]/90 px-1.5 rounded-xl">
          <div className="w-9 h-9 rounded-xl bg-neutral-200 flex items-center justify-center text-neutral-900 shrink-0 shadow">
            <Icons.Plug className="w-4 h-4 fill-current" />
          </div>
          <div className="leading-tight">
            <div className="text-base font-bold text-neutral-100">
              {output.val} <span className="text-xs font-normal text-neutral-300">{output.unit}</span>
            </div>
            <div className="text-xs text-neutral-400">{tile.outputLabel || "Output"}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
