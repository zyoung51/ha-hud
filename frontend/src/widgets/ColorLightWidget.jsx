import { useState, useRef, useEffect } from "react";
import * as Icons from "lucide-react";

const SWATCHES = [
  { label: "Warm", rgb: [255, 166, 77] },
  { label: "Soft White", rgb: [255, 206, 158] },
  { label: "Daylight", rgb: [255, 232, 209] },
  { label: "Cool White", rgb: [255, 255, 255] },
  { label: "Sky", rgb: [120, 175, 255] },
  { label: "Lavender", rgb: [196, 140, 255] },
  { label: "Pink", rgb: [255, 128, 235] },
  { label: "Coral", rgb: [255, 102, 77] },
];

function rgbToHex([r, g, b]) {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const sector = Math.floor(h / 60) % 6;
  const table = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ];
  const [r, g, b] = table[sector] || new Array(0, 0, 0);
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

export default function ColorLightWidget({ tile, entity, callService, spanStyle }) {
  const [open, setOpen] = useState(false);
  const wheelRef = useRef(null);

  const state = entity?.state ?? "off";
  const isOn = state === "on";
  const attrs = entity?.attributes || {};
  const rgb = Array.isArray(attrs.rgb_color) ? attrs.rgb_color : new Array(255, 190, 110);
  const hex = rgbToHex(rgb);
  const brightness = isOn ? Number(attrs.brightness ?? 255) : 0;
  const pct = Math.round((brightness / 255) * 100);
  const effectList = Array.isArray(attrs.effect_list) ? attrs.effect_list : new Array();
  const currentEffect = attrs.effect || "";

  const [localBrightness, setLocalBrightness] = useState(brightness);

  useEffect(() => {
    setLocalBrightness(brightness);
  }, [brightness]);

  const IconComponent = Icons[tile.icon] || Icons.Palette;
  const w = Number(tile.dimensions?.cols ?? tile.cols ?? 10);
  const h = Number(tile.dimensions?.rows ?? tile.rows ?? 10);
  const compact = w < 7 || h < 7;
  const domain = tile.domain || (tile.entityId?.includes(".") ? tile.entityId.split(".")[0] : "light");

  const sendRgb = (nextRgb) => {
    if (!tile.entityId) return;
    callService(domain, "turn_on", {
      entity_id: tile.entityId,
      rgb_color: nextRgb,
    });
  };

  const sendEffect = (effectName) => {
    if (!tile.entityId || !effectName) return;
    callService(domain, "turn_on", { entity_id: tile.entityId, effect: effectName });
  };

  const sendBrightness = (val) => {
    if (!tile.entityId) return;
    const num = Number(val);
    if (num === 0) {
      callService(domain, "turn_off", { entity_id: tile.entityId });
    } else {
      callService(domain, "turn_on", {
        entity_id: tile.entityId,
        brightness: num,
      });
    }
  };

  const handleWheelPick = (e) => {
    if (!wheelRef.current) return;
    const rect = wheelRef.current.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = e.clientX - rect.left - cx;
    const dy = e.clientY - rect.top - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radius = rect.width / 2;
    if (dist > radius) return;

    const angle = (Math.atan2(dy, dx) * (180 / Math.PI) + 360) % 360;
    const saturation = Math.min(1, dist / radius);
    const nextRgb = hsvToRgb(angle, saturation, 1);
    sendRgb(nextRgb);
  };

  const handleQuickToggle = (e) => {
    e.stopPropagation();
    if (!tile.entityId) return;
    callService(domain, "toggle", { entity_id: tile.entityId });
  };

  return (
    <>
      <div
        onClick={() => setOpen(true)}
        title={`${tile.name} (${isOn ? pct + "%" : "off"})`}
        style={{
          ...spanStyle,
          backgroundColor: isOn ? `${hex}26` : "#171717",
          borderColor: isOn ? `${hex}80` : "#262626",
        }}
        className={`${compact ? "p-1 rounded-xl items-center justify-center" : "p-4 rounded-2xl text-left justify-between"} flex flex-col min-h-0 h-full border cursor-pointer transition-all active:scale-95 hover:brightness-110`}
      >
        {compact ? (
          <span
            style={{ backgroundColor: isOn ? `${hex}33` : "#262626", color: isOn ? hex : "#a3a3a3" }}
            className="p-1.5 rounded-lg"
          >
            <IconComponent className="w-4 h-4" />
          </span>
        ) : (
          <>
            <div className="flex justify-between items-start w-full gap-2">
              <span className="font-medium text-base leading-snug text-neutral-100">{tile.name}</span>
              <button
                type="button"
                onClick={handleQuickToggle}
                style={{ backgroundColor: isOn ? `${hex}33` : "#262626", color: isOn ? hex : "#a3a3a3" }}
                className="p-2 rounded-xl shrink-0 cursor-pointer hover:brightness-125"
                title="Toggle power"
              >
                <IconComponent className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center justify-between w-full mt-3">
              <span className="text-xs uppercase tracking-wider font-semibold text-neutral-200">{isOn ? `${pct}%` : "off"}</span>
              <span className="w-4 h-4 rounded-full border border-white/30" style={{ backgroundColor: isOn ? hex : "#404040" }} />
            </div>
          </>
        )}
      </div>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-sm p-6 flex flex-col items-center gap-5 shadow-2xl"
          >
            <div className="w-full flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-neutral-100">{tile.name}</h2>
                <p className="text-xs text-neutral-400">
                  {isOn ? `${pct}% • RGB(${rgb.join(", ")})` : "Off"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleQuickToggle}
                  className={`p-2.5 rounded-full border cursor-pointer ${
                    isOn
                      ? "bg-amber-500/20 border-amber-400/50 text-amber-300"
                      : "bg-neutral-800 border-neutral-700 text-neutral-400"
                  }`}
                  title="Power"
                >
                  <Icons.Power className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-2.5 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
                >
                  <Icons.X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              ref={wheelRef}
              onClick={handleWheelPick}
              style={{
                background:
                  "radial-gradient(circle, #ffffff 0%, transparent 70%), conic-gradient(from 90deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
              }}
              className="w-56 h-56 rounded-full border-4 border-neutral-800 shadow-inner cursor-crosshair relative"
              title="Tap anywhere on the wheel to set color"
            >
              <span
                className="w-5 h-5 rounded-full border-2 border-white shadow-md absolute bottom-2 right-2"
                style={{ backgroundColor: hex }}
              />
            </div>

            <div className="grid grid-cols-4 gap-3">
              {SWATCHES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => sendRgb(s.rgb)}
                  style={{ backgroundColor: rgbToHex(s.rgb) }}
                  className="w-10 h-10 rounded-full border-2 border-white/20 hover:scale-110 transition-transform cursor-pointer"
                  title={s.label}
                />
              ))}
            </div>

            <div className="w-full flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-neutral-400">
                <span>Brightness</span>
                <span>{Math.round((localBrightness / 255) * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="255"
                value={localBrightness}
                onChange={(e) => setLocalBrightness(Number(e.target.value))}
                onMouseUp={(e) => sendBrightness(e.target.value)}
                onTouchEnd={(e) => sendBrightness(e.target.value)}
                style={{ accentColor: hex }}
                className="w-full h-3 rounded-lg cursor-pointer"
              />
            </div>

            {attrs.min_color_temp_kelvin && attrs.max_color_temp_kelvin && (
              <div className="w-full flex flex-col gap-1.5">
                <div className="flex justify-between text-xs text-neutral-400">
                  <span>Color Temp</span>
                  <span>{attrs.color_temp_kelvin || attrs.min_color_temp_kelvin}K</span>
                </div>
                <input
                  type="range"
                  min={attrs.min_color_temp_kelvin}
                  max={attrs.max_color_temp_kelvin}
                  defaultValue={attrs.color_temp_kelvin || attrs.min_color_temp_kelvin}
                  onMouseUp={(e) =>
                    callService(domain, "turn_on", {
                      entity_id: tile.entityId,
                      color_temp_kelvin: Number(e.target.value),
                    })
                  }
                  onTouchEnd={(e) =>
                    callService(domain, "turn_on", {
                      entity_id: tile.entityId,
                      color_temp_kelvin: Number(e.target.value),
                    })
                  }
                  className="w-full h-3 rounded-lg cursor-pointer"
                />
              </div>
            )}
            {effectList.length > 0 && (
              <div className="w-full flex flex-col gap-1.5">
                <label className="text-xs text-neutral-400">Effect</label>
                <select
                  value={currentEffect}
                  onChange={(e) => sendEffect(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-700 focus:border-sky-500 rounded-xl px-3 py-2 text-sm text-neutral-100 focus:outline-none cursor-pointer"
                >
                  <option value="" disabled>Select effect...</option>
                  {effectList.map((eff) => (
                    <option key={eff} value={eff}>{eff}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
