import * as Icons from "lucide-react";
import { getTileColorProps } from "./colorUtils";

function evaluateRangeColor(rawState, ranges = [], defaultColor = "sky") {
  const num = Number(rawState);
  if (Number.isNaN(num) || !Array.isArray(ranges)) {
    return defaultColor;
  }
  for (const rule of ranges) {
    if (rule.below !== undefined && num < Number(rule.below)) {
      return rule.color || defaultColor;
    }
    if (rule.above !== undefined && num > Number(rule.above)) {
      return rule.color || defaultColor;
    }
    if (
      rule.min !== undefined &&
      rule.max !== undefined &&
      num >= Number(rule.min) &&
      num <= Number(rule.max)
    ) {
      return rule.color || defaultColor;
    }
  }
  return defaultColor;
}

export default function StatusWidget({ tile, entity, spanStyle }) {
  const state = entity?.state ?? "—";
  const unit = tile.unit ?? entity?.attributes?.unit_of_measurement ?? "";
  const matchedColor = evaluateRangeColor(state, tile.ranges, tile.defaultColor || tile.color || "sky");
  const { cardClass, badgeClass, cardStyle, badgeStyle } = getTileColorProps(matchedColor);
  const IconComponent = Icons[tile.icon] || Icons.Activity;
  const w = Number(tile.dimensions?.cols ?? tile.cols ?? 10);
  const h = Number(tile.dimensions?.rows ?? tile.rows ?? 10);
  const compact = w < 7 || h < 7;

  return (
    <div
      title={`${tile.name}: ${state}${unit}`}
      style={{ ...spanStyle, ...cardStyle }}
      className={`${compact ? "p-1 rounded-xl items-center justify-center text-center" : "p-4 rounded-2xl text-left justify-between"} flex flex-col min-h-0 h-full border ${cardClass}`}
    >
      {compact ? (
        <div className="flex flex-col items-center justify-center leading-none gap-0.5">
          <IconComponent className="w-3.5 h-3.5 opacity-80" />
          <span className="text-xs font-bold tracking-tight truncate max-w-full">{state}<span className="text-[9px] font-normal opacity-75">{unit}</span></span>
        </div>
      ) : (
        <>
          <div className="flex justify-between items-start w-full gap-2">
            <span className="font-medium text-base leading-snug">{tile.name}</span>
            <div className={`p-2 rounded-xl shrink-0 ${badgeClass}`} style={badgeStyle}>
              <IconComponent className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-1 mt-3">
            <span className="text-2xl font-bold tracking-tight">{state}</span>
            {unit && <span className="text-xs font-semibold opacity-75">{unit}</span>}
          </div>
        </>
      )}
    </div>
  );
}