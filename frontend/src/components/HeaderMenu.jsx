import { useState, useRef, useEffect } from "react";
import * as Icons from "lucide-react";

export default function HeaderMenu({ showGridOverlay, setShowGridOverlay, isEditing, setIsEditing }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, new Array());

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
          open || showGridOverlay || isEditing
            ? "bg-sky-500/20 border-sky-400/50 text-sky-200"
            : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200"
        }`}
        aria-label="Dashboard menu"
      >
        <Icons.MoreVertical className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-neutral-900 border border-neutral-700 rounded-xl shadow-2xl z-50 py-1.5 flex flex-col">
          <button
            type="button"
            onClick={() => { setShowGridOverlay((g) => !g); setIsEditing(false); setOpen(false); }}
            className={`flex items-center justify-between px-3.5 py-2 text-xs font-medium text-left cursor-pointer ${
              showGridOverlay ? "text-sky-300 bg-sky-500/15" : "text-neutral-200 hover:bg-neutral-800"
            }`}
          >
            <span className="flex items-center gap-2"><Icons.Grid3X3 className="w-3.5 h-3.5 text-sky-400" />Grid Overlay</span>
            {showGridOverlay && <Icons.Check className="w-3.5 h-3.5 text-sky-400" />}
          </button>
          <button
            type="button"
            onClick={() => { setIsEditing((p) => !p); setShowGridOverlay(false); setOpen(false); }}
            className={`flex items-center justify-between px-3.5 py-2 text-xs font-medium text-left cursor-pointer ${
              isEditing ? "text-sky-300 bg-sky-500/15" : "text-neutral-200 hover:bg-neutral-800"
            }`}
          >
            <span className="flex items-center gap-2"><Icons.SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />{isEditing ? "Exit Edit Mode" : "Edit Dashboard"}</span>
            {isEditing && <Icons.Check className="w-3.5 h-3.5 text-sky-400" />}
          </button>
        </div>
      )}
    </div>
  );
}
