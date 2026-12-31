import { useState } from "react";

export default function GridOverlay({ cols = 60, rows = 40, onSelectCell }) {
  const [hoverCell, setHoverCell] = useState(null);
  const total = cols * rows;

  return (
    <div
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, 0.72rem)`,
      }}
      className="absolute inset-0 z-30 grid gap-1.5 pointer-events-auto"
    >
      {Array.from({ length: total }).map((_, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const isMajorCol = c % 10 === 0;
        const isMajorRow = r % 10 === 0;
        const isLabel = isMajorCol && isMajorRow;

        return (
          <div
            key={idx}
            onMouseEnter={() => setHoverCell({ c, r })}
            onMouseLeave={() => setHoverCell(null)}
            onClick={() => onSelectCell && onSelectCell(c, r)}
            title={`Col ${c}, Row ${r} (click to lock next tile here)`}
            className={`relative cursor-crosshair transition-colors border-t border-l ${
              isMajorCol ? "border-l-sky-400/50" : "border-l-white/10"
            } ${
              isMajorRow ? "border-t-sky-400/50" : "border-t-white/10"
            } hover:bg-sky-400/35`}
          >
            {isLabel && (
              <span className="absolute top-0.5 left-0.5 text-[9px] leading-none font-mono font-bold text-sky-200 bg-neutral-950/85 px-1 py-0.5 rounded pointer-events-none">
                {c},{r}
              </span>
            )}
          </div>
        );
      })}

      {hoverCell && (
        <div className="fixed top-16 right-4 z-50 bg-neutral-900/95 border border-sky-500/60 text-sky-200 text-xs font-mono px-3 py-1.5 rounded-xl shadow-xl pointer-events-none">
          Col: <strong>{hoverCell.c}</strong> &middot; Row: <strong>{hoverCell.r}</strong> (click to set)
        </div>
      )}
    </div>
  );
}
