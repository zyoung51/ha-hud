export const PALETTE = {
  sky: {
    hex: "#38bdf8",
    card: "bg-sky-500/20 border-sky-400/50 text-sky-100",
    badge: "bg-sky-500/25 text-sky-300",
  },
  amber: {
    hex: "#fbbf24",
    card: "bg-amber-500/20 border-amber-400/50 text-amber-100",
    badge: "bg-amber-500/25 text-amber-300",
  },
  emerald: {
    hex: "#34d399",
    card: "bg-emerald-500/20 border-emerald-400/50 text-emerald-100",
    badge: "bg-emerald-500/25 text-emerald-300",
  },
  rose: {
    hex: "#fb7185",
    card: "bg-rose-500/20 border-rose-400/50 text-rose-100",
    badge: "bg-rose-500/25 text-rose-300",
  },
  violet: {
    hex: "#a78bfa",
    card: "bg-violet-500/20 border-violet-400/50 text-violet-100",
    badge: "bg-violet-500/25 text-violet-300",
  },
  orange: {
    hex: "#fb923c",
    card: "bg-orange-500/20 border-orange-400/50 text-orange-100",
    badge: "bg-orange-500/25 text-orange-300",
  },
  cyan: {
    hex: "#22d3ee",
    card: "bg-cyan-500/20 border-cyan-400/50 text-cyan-100",
    badge: "bg-cyan-500/25 text-cyan-300",
  },
  indigo: {
    hex: "#818cf8",
    card: "bg-indigo-500/20 border-indigo-400/50 text-indigo-100",
    badge: "bg-indigo-500/25 text-indigo-300",
  },
  lime: {
    hex: "#a3e635",
    card: "bg-lime-500/20 border-lime-400/50 text-lime-100",
    badge: "bg-lime-500/25 text-lime-300",
  },
  pink: {
    hex: "#f472b6",
    card: "bg-pink-500/20 border-pink-400/50 text-pink-100",
    badge: "bg-pink-500/25 text-pink-300",
  },
  slate: {
    hex: "#94a3b8",
    card: "bg-slate-800/80 border-slate-700 text-slate-300",
    badge: "bg-slate-700/60 text-slate-300",
  },
  neutral: {
    hex: "#737373",
    card: "bg-neutral-900 border-neutral-800 text-neutral-300",
    badge: "bg-neutral-800 text-neutral-400",
  },
};

export function resolveColorHex(colorName = "sky") {
  if (!colorName) return PALETTE.sky.hex;
  if (colorName.startsWith("#")) return colorName;
  return PALETTE[colorName]?.hex || PALETTE.sky.hex;
}

export function getTileColorProps(colorName = "neutral") {
  if (!colorName || colorName === "neutral") {
    return {
      cardClass: PALETTE.neutral.card,
      badgeClass: PALETTE.neutral.badge,
      cardStyle: undefined,
      badgeStyle: undefined,
    };
  }
  if (colorName.startsWith("#")) {
    return {
      cardClass: "text-neutral-100",
      badgeClass: "",
      cardStyle: {
        backgroundColor: `${colorName}26`,
        borderColor: `${colorName}80`,
      },
      badgeStyle: {
        backgroundColor: `${colorName}33`,
        color: colorName,
      },
    };
  }
  const preset = PALETTE[colorName] || PALETTE.sky;
  return {
    cardClass: preset.card,
    badgeClass: preset.badge,
    cardStyle: undefined,
    badgeStyle: undefined,
  };
}
