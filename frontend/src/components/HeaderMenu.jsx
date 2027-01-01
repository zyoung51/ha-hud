import { useState, useRef, useEffect } from "react";
import * as Icons from "lucide-react";

export default function HeaderMenu({ showGridOverlay, setShowGridOverlay, liveTileEdit, setLiveTileEdit, onOpenPanelEdit, onOpenAssets, isEditing, setIsEditing }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, new Array());

  const activeAny = open || showGridOverlay || liveTileEdit || isEditing;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
          activeAny
            ? "bg-sky-500/20 border-sky-400/50 text-sky-200"
            : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200"
        }`}
        aria-label="Dashboard menu"
      >
        <Icons.MoreVertical className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-52 bg-neutral-900 border border-neutral-700 rounded-xl shadow-2xl z-50 py-1.5 flex flex-col">
          <button
            type="button"
            onClick={() => { setLiveTileEdit((v) => !v); setShowGridOverlay(false); setIsEditing(false); setOpen(false); }}
            className={`flex items-center justify-between px-3.5 py-2 text-xs font-medium text-left cursor-pointer ${
              liveTileEdit ? "text-sky-300 bg-sky-500/15" : "text-neutral-200 hover:bg-neutral-800"
            }`}
          >
            <span className="flex items-center gap-2"><Icons.MousePointerClick className="w-3.5 h-3.5 text-emerald-400" />Live Tile Edit</span>
            {liveTileEdit && <Icons.Check className="w-3.5 h-3.5 text-sky-400" />}
          </button>
          <button
            type="button"
            onClick={() => { setOpen(false); onOpenPanelEdit(); }}
            className="flex items-center justify-between px-3.5 py-2 text-xs font-medium text-left text-neutral-200 hover:bg-neutral-800 cursor-pointer"
          >
            <span className="flex items-center gap-2"><Icons.Settings2 className="w-3.5 h-3.5 text-violet-400" />Panel Settings</span>
          </button>
          <button
            type="button"
            onClick={() => { setOpen(false); onOpenAssets(); }}
            className="flex items-center justify-between px-3.5 py-2 text-xs font-medium text-left text-neutral-200 hover:bg-neutral-800 cursor-pointer"
          >
            <span className="flex items-center gap-2"><Icons.Images className="w-3.5 h-3.5 text-cyan-400" />Asset Manager</span>
          </button>
          <button
            type="button"
            onClick={() => { setShowGridOverlay((g) => !g); setLiveTileEdit(false); setIsEditing(false); setOpen(false); }}
            className={`flex items-center justify-between px-3.5 py-2 text-xs font-medium text-left cursor-pointer ${
              showGridOverlay ? "text-sky-300 bg-sky-500/15" : "text-neutral-200 hover:bg-neutral-800"
            }`}
          >
            <span className="flex items-center gap-2"><Icons.Grid3X3 className="w-3.5 h-3.5 text-sky-400" />Grid Overlay</span>
            {showGridOverlay && <Icons.Check className="w-3.5 h-3.5 text-sky-400" />}
          </button>
          <button
            type="button"
            onClick={() => { setIsEditing((p) => !p); setLiveTileEdit(false); setShowGridOverlay(false); setOpen(false); }}
            className={`flex items-center justify-between px-3.5 py-2 text-xs font-medium text-left cursor-pointer ${
              isEditing ? "text-sky-300 bg-sky-500/15" : "text-neutral-200 hover:bg-neutral-800"
            }`}
          >
            <span className="flex items-center gap-2"><Icons.SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />{isEditing ? "Exit YAML Editor" : "Edit YAML & Panels"}</span>
            {isEditing && <Icons.Check className="w-3.5 h-3.5 text-sky-400" />}
          </button>
        </div>
      )}
    </div>
  );
}
