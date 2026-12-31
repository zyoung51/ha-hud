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

  return (
    <div
      style={{ ...spanStyle, ...cardStyle }}
      className={`p-4 rounded-2xl text-left flex flex-col justify-between min-h-0 h-full border ${cardClass}`}
    >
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
    </div>
  );
}
