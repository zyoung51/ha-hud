import { useState, useMemo, useRef, useEffect } from "react";
import * as Icons from "lucide-react";

const ALL_ICON_NAMES = Object.keys(Icons)
  .filter(
    (key) =>
      /^[A-Z]/.test(key) &&
      key !== "Icon" &&
      !key.endsWith("Icon") &&
      !key.startsWith("Lucide") &&
      (typeof Icons[key] === "function" || typeof Icons[key] === "object")
  )
  .sort();

export default function IconPicker({ value, onChange, placeholder = "Icon" }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filteredIcons = useMemo(() => {
    const q = (value || "").trim().toLowerCase();
    if (!q) return ALL_ICON_NAMES.slice(0, 80);
    return ALL_ICON_NAMES.filter((name) => name.toLowerCase().includes(q)).slice(0, 80);
  }, [value]);

  const ActiveIcon = Icons[value] || Icons.HelpCircle;

  return (
    <div ref={containerRef} className="relative inline-block">
      <div className="flex items-center bg-neutral-950 border border-neutral-700 focus-within:border-sky-500 rounded-lg px-2 py-1 gap-1.5">
        <ActiveIcon className="w-4 h-4 text-sky-400 shrink-0" />
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          spellCheck={false}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          className="bg-transparent text-sm text-neutral-100 focus:outline-none w-28"
        />
      </div>

      {open && (
        <div className="absolute left-0 mt-1.5 w-72 max-h-64 overflow-y-auto bg-neutral-900 border border-neutral-700 rounded-xl shadow-2xl z-50 p-1.5">
          {filteredIcons.length === 0 ? (
            <div className="text-xs text-neutral-500 px-3 py-2">No matching icons</div>
          ) : (
            <div className="grid grid-cols-2 gap-1">
              {filteredIcons.map((name) => {
                const IconComp = Icons[name];
                const isSelected = name === value;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      onChange(name);
                      setOpen(false);
                    }}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                        : "text-neutral-300 hover:bg-neutral-800"
                    }`}
                  >
                    <IconComp className="w-4 h-4 shrink-0 text-neutral-200" />
                    <span className="truncate">{name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
