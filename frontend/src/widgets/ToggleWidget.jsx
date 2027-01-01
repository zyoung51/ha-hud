import * as Icons from "lucide-react";

const COLOR_STYLES = {
  amber:   { onBg: "bg-amber-500/20 border-amber-400/50 text-amber-100",     iconBg: "bg-amber-400/20 text-amber-300" },
  emerald: { onBg: "bg-emerald-500/20 border-emerald-400/50 text-emerald-100", iconBg: "bg-emerald-400/20 text-emerald-300" },
  sky:     { onBg: "bg-sky-500/20 border-sky-400/50 text-sky-100",           iconBg: "bg-sky-400/20 text-sky-300" },
  violet:  { onBg: "bg-violet-500/20 border-violet-400/50 text-violet-100",  iconBg: "bg-violet-400/20 text-violet-300" },
  rose:    { onBg: "bg-rose-500/20 border-rose-400/50 text-rose-100",        iconBg: "bg-rose-400/20 text-rose-300" },
  cyan:    { onBg: "bg-cyan-500/20 border-cyan-400/50 text-cyan-100",        iconBg: "bg-cyan-400/20 text-cyan-300" },
  neutral: { onBg: "bg-neutral-900 border-neutral-800 text-neutral-400",     iconBg: "bg-neutral-800 text-neutral-400" },
};

export default function ToggleWidget({ tile, entity, callService, spanStyle }) {
  const state = entity?.state ?? "unavailable";
  const onStates = tile.onStates || new Array("on", "open", "unlocked", "home", "active");
  const isOn = onStates.includes(state);

  const onStyle = COLOR_STYLES[tile.onColor || "amber"] || COLOR_STYLES.amber;
  const offStyle = COLOR_STYLES[tile.offColor || "neutral"] || COLOR_STYLES.neutral;
  const activeStyle = isOn ? onStyle : offStyle;

  const IconComponent = Icons[tile.icon] || Icons.Power;
  const w = Number(tile.dimensions?.cols ?? tile.cols ?? 10);
  const h = Number(tile.dimensions?.rows ?? tile.rows ?? 10);
  const compact = w < 7 || h < 7;

  const activeImage = isOn
    ? (tile.onImage || tile.backgroundImage || tile.offImage)
    : (tile.offImage || tile.backgroundImage || tile.onImage);

  const imageStyle = activeImage
    ? {
        backgroundImage: isOn
          ? `linear-gradient(to bottom, rgba(15, 18, 22, 0.18), rgba(12, 14, 18, 0.62)), url('/api/images/files/${activeImage}')`
          : `linear-gradient(to bottom, rgba(8, 10, 14, 0.58), rgba(8, 10, 14, 0.88)), url('/api/images/files/${activeImage}')`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {};

  const handleClick = () => {
    if (!tile.entityId) return;
    const domain = tile.domain || (tile.entityId.includes(".") ? tile.entityId.split(".")[0] : "homeassistant");
    const service = tile.service || "toggle";
    callService(domain, service, { entity_id: tile.entityId });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`${tile.name} (${state})`}
      style={{ ...spanStyle, ...imageStyle }}
      className={`${compact ? "p-1 rounded-xl items-center justify-center" : "p-4 rounded-2xl text-left justify-between"} flex flex-col min-h-0 h-full border transition-all duration-300 active:scale-95 cursor-pointer ${
        activeImage ? (isOn ? "border-amber-400/60 text-white shadow-lg" : "border-neutral-800 text-neutral-300") : activeStyle.onBg
      }`}
    >
      {compact ? (
        <span className={`p-1.5 rounded-lg backdrop-blur-xs ${activeStyle.iconBg}`}>
          <IconComponent className="w-4 h-4" />
        </span>
      ) : (
        <>
          <div className="flex justify-between items-start w-full gap-2">
            <span className="font-medium text-base leading-snug drop-shadow">{tile.name}</span>
            <span className={`p-2 rounded-xl shrink-0 backdrop-blur-xs ${activeStyle.iconBg}`}>
              <IconComponent className="w-5 h-5" />
            </span>
          </div>
          <div className="flex items-center justify-between w-full mt-3">
            <span className="text-xs uppercase tracking-wider opacity-85 font-semibold drop-shadow">{state}</span>
          </div>
        </>
      )}
    </button>
  );
}