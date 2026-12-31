import { useState, useRef, useEffect } from "react";
import { PALETTE, resolveColorHex } from "../widgets/colorUtils";

const COLOR_NAMES = Object.keys(PALETTE);

export default function ColorPicker({ label, value, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hex = resolveColorHex(value || "sky");

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 bg-neutral-950 border border-neutral-700 hover:border-neutral-500 rounded-lg px-2.5 py-1 text-sm cursor-pointer"
        title={label}
      >
        <span
          className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
          style={{ backgroundColor: hex }}
        />
        <span className="text-neutral-400 text-xs">{label}:</span>
        <span className="text-neutral-100 font-medium">{value}</span>
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 w-52 bg-neutral-900 border border-neutral-700 rounded-xl shadow-2xl z-50 p-2">
          <div className="grid grid-cols-2 gap-1 mb-2">
            {COLOR_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  onChange(name);
                  setOpen(false);
                }}
                className={`flex items-center gap-2 px-2 py-1 rounded-lg text-xs text-left cursor-pointer ${
                  value === name
                    ? "bg-sky-500/20 text-sky-200 border border-sky-500/40"
                    : "text-neutral-300 hover:bg-neutral-800"
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                  style={{ backgroundColor: PALETTE[name].hex }}
                />
                <span className="truncate">{name}</span>
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="#hex (e.g. #38bdf8)"
            value={(value || "").startsWith("#") ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs text-neutral-100 focus:outline-none focus:border-sky-500"
          />
        </div>
      )}
    </div>
  );
}
