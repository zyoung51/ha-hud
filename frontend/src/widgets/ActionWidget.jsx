import { useState } from "react";
import * as Icons from "lucide-react";
import { getTileColorProps } from "./colorUtils";

export default function ActionWidget({ tile, callService, spanStyle }) {
  const [triggered, setTriggered] = useState(false);
  const { cardClass, badgeClass, cardStyle, badgeStyle } = getTileColorProps(tile.color || "violet");
  const IconComponent = Icons[tile.icon] || Icons.Zap;

  const handlePress = () => {
    if (!tile.domain || !tile.service) return;
    callService(tile.domain, tile.service, tile.serviceData || {});
    setTriggered(true);
    setTimeout(() => setTriggered(false), 600);
  };

  return (
    <button
      type="button"
      onClick={handlePress}
      style={{ ...spanStyle, ...cardStyle }}
      className={`p-4 rounded-2xl text-left flex flex-col justify-between min-h-0 h-full transition-all active:scale-95 border cursor-pointer hover:brightness-110 ${cardClass} ${
        triggered ? "ring-2 ring-white/60" : ""
      }`}
    >
      <div className="flex justify-between items-start w-full gap-2">
        <span className="font-medium text-base leading-snug">{tile.name}</span>
        <div className={`p-2 rounded-xl shrink-0 ${badgeClass}`} style={badgeStyle}>
          <IconComponent className="w-5 h-5" />
        </div>
      </div>

      <div className="flex items-center justify-between w-full mt-3">
        <span className="text-xs uppercase tracking-wider font-semibold opacity-80">
          {triggered ? "Sent!" : tile.subtitle || "Trigger"}
        </span>
      </div>
    </button>
  );
}
