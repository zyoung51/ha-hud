import { useState, useRef, useEffect } from "react";
import * as Icons from "lucide-react";

export default function ImagePicker({ label = "Image", value, onChange, images, onUploaded }) {
  const [fetchedImages, setFetchedImages] = useState([]);
  const list = Array.isArray(images) && images.length > 0 ? images : fetchedImages;

  const loadList = async () => {
    try {
      const r = await fetch("/api/images");
      if (r.ok) {
        const d = await r.json();
        setFetchedImages(d.images || []);
      }
    } catch {}
  };

  useEffect(() => {
    if (!images || images.length === 0) loadList();
  }, [images]);
  const [open, setOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [uploading, setUploading] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, new Array());

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("name", customName.trim());
      const res = await fetch("/api/images", { method: "POST", body: form });
      const data = await res.json();
      if (res.ok && data.filename) {
        onChange(data.filename);
        setCustomName("");
        await loadList();
        if (onUploaded) await onUploaded();
        setOpen(false);
      } else {
        alert(data.detail || "Upload failed");
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 bg-neutral-950 border border-neutral-700 hover:border-neutral-500 rounded-lg px-2.5 py-1 text-sm cursor-pointer"
      >
        {value ? (
          <img
            src={`/api/images/files/${value}`}
            alt={value}
            className="w-4 h-4 rounded object-cover border border-white/20 shrink-0"
          />
        ) : (
          <Icons.Image className="w-4 h-4 text-neutral-400 shrink-0" />
        )}
        <span className="text-neutral-400 text-xs">{label}:</span>
        <span className="text-neutral-100 font-medium max-w-28 truncate">
          {value || "None"}
        </span>
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 w-72 bg-neutral-900 border border-neutral-700 rounded-xl shadow-2xl z-50 p-2.5 flex flex-col gap-2">
          <div className="max-h-48 overflow-y-auto flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left cursor-pointer ${
                !value ? "bg-sky-500/20 text-sky-200 border border-sky-500/40" : "text-neutral-400 hover:bg-neutral-800"
              }`}
            >
              <Icons.Ban className="w-4 h-4 shrink-0" />
              <span>None (Use Color)</span>
            </button>

            {list.map((img) => (
              <button
                key={img}
                type="button"
                onClick={() => {
                  onChange(img);
                  setOpen(false);
                }}
                className={`flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-xs text-left cursor-pointer ${
                  value === img
                    ? "bg-sky-500/20 text-sky-200 border border-sky-500/40"
                    : "text-neutral-200 hover:bg-neutral-800"
                }`}
              >
                <img
                  src={`/api/images/files/${img}`}
                  alt={img}
                  className="w-8 h-8 rounded object-cover border border-white/10 shrink-0"
                />
                <span className="truncate font-medium">{img}</span>
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-neutral-800 flex flex-col gap-1.5">
            <span className="text-[11px] text-neutral-400 font-medium">Upload New Picture</span>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Readable name (e.g. Pool House)"
              className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs text-neutral-100 focus:outline-none focus:border-sky-500"
            />
            <label className="flex items-center justify-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium py-1.5 px-2 rounded-lg cursor-pointer">
              <Icons.Upload className="w-3.5 h-3.5" />
              <span>{uploading ? "Uploading..." : "Choose & Upload Image"}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
