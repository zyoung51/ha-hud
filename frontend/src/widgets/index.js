import ToggleWidget from "./ToggleWidget";
import DimmerWidget from "./DimmerWidget";
import StatusWidget from "./StatusWidget";
import ActionWidget from "./ActionWidget";
import ColorLightWidget from "./ColorLightWidget";
import EnergyFlowWidget from "./EnergyFlowWidget";

function withLayout(snippet, { cols, rows, col, row, backgroundImage } = {}) {
  const w = cols ?? 10;
  const h = rows ?? 10;
  let out = `${snippet}\n        dimensions:\n          cols: ${w}\n          rows: ${h}`;
  const hasCol = col !== undefined && col !== null && col !== "";
  const hasRow = row !== undefined && row !== null && row !== "";
  if (hasCol || hasRow) {
    out += "\n        position:";
    if (hasCol) out += `\n          col: ${col}`;
    if (hasRow) out += `\n          row: ${row}`;
  }
  if (backgroundImage) out += `\n        backgroundImage: ${backgroundImage}`;
  return out;
}

export const WIDGET_REGISTRY = {
  toggle: {
    label: "Binary Toggle (On/Off)",
    component: ToggleWidget,
    defaultCols: 10,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, col, row, onColor, offColor, onImage, offImage, backgroundImage }) => {
      const targetEntity = entityId || "light.living_room";
      const domain = targetEntity.includes(".") ? targetEntity.split(".")[0] : "light";
      let snippet = `      - type: toggle
        entityId: ${targetEntity}
        name: ${name || "New Toggle"}
        icon: ${icon || "Power"}
        onColor: ${onColor || "amber"}
        offColor: ${offColor || "neutral"}
        domain: ${domain}
        service: toggle`;
      if (onImage) snippet += `\n        onImage: ${onImage}`;
      if (offImage) snippet += `\n        offImage: ${offImage}`;
      return withLayout(snippet, { cols, rows, col, row, backgroundImage });
    },
  },
  dimmer: {
    label: "Dimmer (Gradient Range)",
    component: DimmerWidget,
    defaultCols: 20,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, col, row, color, min, max, backgroundImage }) =>
      withLayout(`      - type: dimmer
        entityId: ${entityId || "light.living_room"}
        name: ${name || "New Dimmer"}
        icon: ${icon || "SunDim"}
        color: ${color || "amber"}
        attribute: brightness
        min: ${min ?? 0}
        max: ${max ?? 255}`, { cols, rows, col, row, backgroundImage }),
  },
  rgb: {
    label: "Color Light (Wheel Popup)",
    component: ColorLightWidget,
    defaultCols: 10,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, col, row, backgroundImage }) =>
      withLayout(`      - type: rgb
        entityId: ${entityId || "light.maddies_light"}
        name: ${name || "Color Light"}
        icon: ${icon || "Palette"}`, { cols, rows, col, row, backgroundImage }),
  },
  energy: {
    label: "Energy & Solar Flow",
    component: EnergyFlowWidget,
    defaultCols: 20,
    defaultRows: 20,
    buildYamlSnippet: ({
      entityId,
      name,
      cols,
      rows,
      col,
      row,
      energyInputEntity,
      energyOutputEntity,
      energySolarEntity,
      energyBatteryLevelEntity,
      energyBatteryPowerEntity,
      backgroundImage,
    }) => {
      const lines = new Array(
        "      - type: energy",
        "        name: " + (name || "Power Flow"),
        "        homeEntity: " + (entityId || "sensor.home_power"),
        "        inputEntity: " + (energyInputEntity || "sensor.grid_input_power"),
        "        outputEntity: " + (energyOutputEntity || "sensor.total_output_power")
      );
      if (energySolarEntity) lines.push("        solarEntity: " + energySolarEntity);
      if (energyBatteryLevelEntity) lines.push("        batteryLevelEntity: " + energyBatteryLevelEntity);
      if (energyBatteryPowerEntity) lines.push("        batteryPowerEntity: " + energyBatteryPowerEntity);
      return withLayout(lines.join("\n"), { cols: cols || 20, rows: rows || 20, col, row, backgroundImage });
    },
  },
  status: {
    label: "Status (Value + Range Check)",
    component: StatusWidget,
    defaultCols: 10,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, col, row, color, backgroundImage }) =>
      withLayout(`      - type: status
        entityId: ${entityId || "sensor.temperature"}
        name: ${name || "New Status"}
        icon: ${icon || "Thermometer"}
        defaultColor: ${color || "sky"}
        ranges:
          - below: 60
            color: cyan
          - min: 60
            max: 75
            color: emerald
          - above: 75
            color: rose`, { cols, rows, col, row, backgroundImage }),
  },
  action: {
    label: "Action (Static Push Button)",
    component: ActionWidget,
    defaultCols: 10,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, col, row, color, subtitle, domain, service, backgroundImage }) =>
      withLayout(`      - type: action
        name: ${name || "Run Action"}
        subtitle: ${subtitle || "Trigger"}
        icon: ${icon || "Zap"}
        color: ${color || "violet"}
        domain: ${domain || "scene"}
        service: ${service || "turn_on"}
        serviceData:
          entity_id: ${entityId || "scene.movie_night"}`, { cols, rows, col, row, backgroundImage }),
  },
};

export function resolveWidget(type) {
  return WIDGET_REGISTRY[type] || WIDGET_REGISTRY.toggle;
}
