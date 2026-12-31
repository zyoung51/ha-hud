import ToggleWidget from "./ToggleWidget";
import DimmerWidget from "./DimmerWidget";
import StatusWidget from "./StatusWidget";
import ActionWidget from "./ActionWidget";
import ColorLightWidget from "./ColorLightWidget";
import EnergyFlowWidget from "./EnergyFlowWidget";

function withExtras(snippet, { backgroundImage, col, row } = {}) {
  let out = snippet;
  if (col !== undefined && col !== null && col !== "") out += `\n        col: ${col}`;
  if (row !== undefined && row !== null && row !== "") out += `\n        row: ${row}`;
  if (backgroundImage) out += `\n        backgroundImage: ${backgroundImage}`;
  return out;
}

export const WIDGET_REGISTRY = {
  toggle: {
    label: "Binary Toggle (On/Off)",
    component: ToggleWidget,
    defaultCols: 10,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, onColor, offColor, onImage, offImage, backgroundImage, col, row }) => {
      const targetEntity = entityId || "light.living_room";
      const domain = targetEntity.includes(".") ? targetEntity.split(".")[0] : "light";
      let snippet = `      - type: toggle
        entityId: ${targetEntity}
        name: ${name || "New Toggle"}
        icon: ${icon || "Power"}
        onColor: ${onColor || "amber"}
        offColor: ${offColor || "neutral"}
        cols: ${cols}
        rows: ${rows}
        domain: ${domain}
        service: toggle`;
      if (onImage) snippet += `\n        onImage: ${onImage}`;
      if (offImage) snippet += `\n        offImage: ${offImage}`;
      return withExtras(snippet, { backgroundImage, col, row });
    },
  },
  dimmer: {
    label: "Dimmer (Gradient Range)",
    component: DimmerWidget,
    defaultCols: 20,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, color, min, max, backgroundImage, col, row }) =>
      withExtras(`      - type: dimmer
        entityId: ${entityId || "light.living_room"}
        name: ${name || "New Dimmer"}
        icon: ${icon || "SunDim"}
        color: ${color || "amber"}
        attribute: brightness
        min: ${min ?? 0}
        max: ${max ?? 255}
        cols: ${cols}
        rows: ${rows}`, { backgroundImage, col, row }),
  },
  rgb: {
    label: "Color Light (Wheel Popup)",
    component: ColorLightWidget,
    defaultCols: 10,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, backgroundImage, col, row }) =>
      withExtras(`      - type: rgb
        entityId: ${entityId || "light.maddies_light"}
        name: ${name || "Color Light"}
        icon: ${icon || "Palette"}
        cols: ${cols}
        rows: ${rows}`, { backgroundImage, col, row }),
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
      lines.push("        cols: " + (cols || 20));
      lines.push("        rows: " + (rows || 20));
      if (col !== undefined && col !== null && col !== "") lines.push("        col: " + col);
      if (row !== undefined && row !== null && row !== "") lines.push("        row: " + row);
      if (backgroundImage) lines.push("        backgroundImage: " + backgroundImage);
      return lines.join("\n");
    },
  },
  status: {
    label: "Status (Value + Range Check)",
    component: StatusWidget,
    defaultCols: 10,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, color, backgroundImage, col, row }) =>
      withExtras(`      - type: status
        entityId: ${entityId || "sensor.temperature"}
        name: ${name || "New Status"}
        icon: ${icon || "Thermometer"}
        defaultColor: ${color || "sky"}
        cols: ${cols}
        rows: ${rows}
        ranges:
          - below: 60
            color: cyan
          - min: 60
            max: 75
            color: emerald
          - above: 75
            color: rose`, { backgroundImage, col, row }),
  },
  action: {
    label: "Action (Static Push Button)",
    component: ActionWidget,
    defaultCols: 10,
    defaultRows: 10,
    buildYamlSnippet: ({ entityId, name, icon, cols, rows, color, subtitle, domain, service, backgroundImage, col, row }) =>
      withExtras(`      - type: action
        name: ${name || "Run Action"}
        subtitle: ${subtitle || "Trigger"}
        icon: ${icon || "Zap"}
        color: ${color || "violet"}
        cols: ${cols}
        rows: ${rows}
        domain: ${domain || "scene"}
        service: ${service || "turn_on"}
        serviceData:
          entity_id: ${entityId || "scene.movie_night"}`, { backgroundImage, col, row }),
  },
};

export function resolveWidget(type) {
  return WIDGET_REGISTRY[type] || WIDGET_REGISTRY.toggle;
}
