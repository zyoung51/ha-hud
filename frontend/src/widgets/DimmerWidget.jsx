import { useState, useEffect, useRef } from "react";
import * as Icons from "lucide-react";

const GRADIENT_STYLES = {
  amber:   { fill: "rgba(245, 158, 11, 0.34)", border: "border-amber-400/50",   iconBg: "bg-amber-400/20 text-amber-300" },
  emerald: { fill: "rgba(16, 185, 129, 0.34)", border: "border-emerald-400/50", iconBg: "bg-emerald-400/20 text-emerald-300" },
  sky:     { fill: "rgba(14, 165, 233, 0.34)", border: "border-sky-400/50",     iconBg: "bg-sky-400/20 text-sky-300" },
  violet:  { fill: "rgba(139, 92, 246, 0.34)", border: "border-violet-400/50",  iconBg: "bg-violet-400/20 text-violet-300" },
  rose:    { fill: "rgba(244, 63, 94, 0.34)",  border: "border-rose-400/50",    iconBg: "bg-rose-400/20 text-rose-300" },
  cyan:    { fill: "rgba(6, 182, 212, 0.34)",   border: "border-cyan-400/50",    iconBg: "bg-cyan-400/20 text-cyan-300" },
};

export default function DimmerWidget({ tile, entity, callService, spanStyle }) {
  const attrName = tile.attribute || "brightness";
  const min = Number(tile.min ?? 0);
  const max = Number(tile.max ?? 255);

  const isOn = entity?.state === "on";
  const rawAttr = entity?.attributes?.[attrName];
  const entityVal = isOn ? Number(rawAttr ?? max) : min;

  const [localVal, setLocalVal] = useState(entityVal);
  const [dragging, setDragging] = useState(false);
  const lockUntilRef = useRef(0);
  const tileRef = useRef(null);
  const startXRef = useRef(0);
  const movedRef = useRef(false);

  useEffect(() => {
    if (!dragging) {
      lockUntilRef.current = 0;
      setLocalVal(entityVal);
    }
  }, [entity?.state]);

  useEffect(() => {
    if (!dragging && Date.now() >= lockUntilRef.current) {
      setLocalVal(entityVal);
    }
  }, [entityVal, dragging]);

  const style = GRADIENT_STYLES[tile.color || "amber"] || GRADIENT_STYLES.amber;
  const IconComponent = Icons[tile.icon] || Icons.SunDim;
  const w = Number(tile.dimensions?.cols ?? tile.cols ?? 20);
  const h = Number(tile.dimensions?.rows ?? tile.rows ?? 10);
  const compact = w < 7 || h < 7;
  const domain = tile.domain || (tile.entityId?.includes(".") ? tile.entityId.split(".")[0] : "light");

  const pct = Math.max(0, Math.min(100, Math.round(((localVal - min) / (max - min || 1)) * 100)));
  const active = localVal > min;

  const commitValue = (val) => {
    const num = Math.max(min, Math.min(max, Math.round(Number(val))));
    setLocalVal(num);
    setDragging(false);
    lockUntilRef.current = Date.now() + 1800;

    if (!tile.entityId) return;
    if (num <= min) {
      callService(domain, "turn_off", { entity_id: tile.entityId });
    } else {
      callService(domain, "turn_on", {
        entity_id: tile.entityId,
        [attrName]: num,
      });
    }
  };

  const valFromClientX = (clientX) => {
    if (!tileRef.current) return localVal;
    const rect = tileRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / (rect.width || 1)));
    return Math.round(min + ratio * (max - min));
  };

  const handlePointerDown = (e) => {
    if (e.target.closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startXRef.current = e.clientX;
    movedRef.current = false;
    setDragging(true);
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    if (Math.abs(e.clientX - startXRef.current) > 5) movedRef.current = true;
    if (movedRef.current) setLocalVal(valFromClientX(e.clientX));
  };

  const handlePointerUp = (e) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (movedRef.current) commitValue(valFromClientX(e.clientX));
    else commitValue(active ? min : max);
  };

  const handleToggleIcon = (e) => {
    e.stopPropagation();
    commitValue(active ? min : max);
  };

  return (
    <div
      ref={tileRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => setDragging(false)}
      title={`${tile.name} (${active ? pct + "%" : "off"})`}
      style={{
        ...spanStyle,
        backgroundImage: spanStyle?.backgroundImage
          ? `${spanStyle.backgroundImage}, linear-gradient(to right, ${style.fill} ${pct}%, transparent ${pct}%)`
          : `linear-gradient(to right, ${style.fill} ${pct}%, rgba(23, 23, 23, 0.92) ${pct}%)`,
      }}
      className={`${compact ? "p-1 rounded-xl items-center justify-center" : "p-4 rounded-2xl text-left justify-between"} flex flex-col min-h-0 h-full border transition-colors relative overflow-hidden select-none touch-none cursor-ew-resize ${
        active ? style.border : "border-neutral-800"
      }`}
    >
      {compact ? (
        <div className="flex flex-col items-center justify-center gap-0.5 z-10 pointer-events-none leading-none">
          <IconComponent className={`w-4 h-4 ${active ? "text-amber-300" : "text-neutral-400"}`} />
          <span className="text-[10px] font-bold text-neutral-100 drop-shadow">{active ? `${pct}%` : "off"}</span>
        </div>
      ) : (
        <>
          <div className="flex justify-between items-start w-full gap-2 z-10 pointer-events-none">
            <span className="font-medium text-base leading-snug text-neutral-100 drop-shadow truncate">
              {tile.name}
            </span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleToggleIcon}
              className={`p-2 rounded-xl shrink-0 cursor-pointer pointer-events-auto transition-transform active:scale-90 ${
                active ? style.iconBg : "bg-neutral-800 text-neutral-400"
              }`}
              title="Toggle on/off"
            >
              <IconComponent className="w-5 h-5" />
            </button>
          </div>

          <div className="w-full mt-2 z-10 flex flex-col gap-1.5 pointer-events-none">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="uppercase tracking-wider text-neutral-200 drop-shadow">
                {active ? `${pct}%` : "off"}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-neutral-400">
                {dragging ? "Release to set" : "Tap or slide"}
              </span>
            </div>
            <div className="w-full h-1.5 bg-neutral-800/90 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400/90 rounded-full transition-all duration-75"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
