import { useState, useEffect, useRef } from "react";
import * as Icons from "lucide-react";
import { WIDGET_REGISTRY, resolveWidget } from "./widgets";
import IconPicker from "./components/IconPicker";
import ColorPicker from "./components/ColorPicker";
import ImagePicker from "./components/ImagePicker";
import HeaderMenu from "./components/HeaderMenu";
import TileEditModal from "./components/TileEditModal";
import PanelEditModal from "./components/PanelEditModal";
import AssetManagerModal from "./components/AssetManagerModal";
import GridOverlay from "./components/GridOverlay";

const WIDGET_TYPES = Object.keys(WIDGET_REGISTRY);

export default function App() {
  const [config, setConfig] = useState({ panels: [], alerts: [] });
  const [entities, setEntities] = useState({});
  const [activePanelId, setActivePanelId] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [rawYaml, setRawYaml] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [wsConnected, setWsConnected] = useState(false);

  // New Panel form state
  const [newPanelLabel, setNewPanelLabel] = useState("");
  const [newPanelIcon, setNewPanelIcon] = useState("LayoutGrid");
  const [newPanelImage, setNewPanelImage] = useState("");
  const [newPanelMaxCols, setNewPanelMaxCols] = useState("");
  const [newPanelMaxRows, setNewPanelMaxRows] = useState("");
  const [tileCol, setTileCol] = useState("");
  const [tileRow, setTileRow] = useState("");
  const [showGridOverlay, setShowGridOverlay] = useState(false);
  const [liveTileEdit, setLiveTileEdit] = useState(false);
  const [editingTileIdx, setEditingTileIdx] = useState(null);
  const [editingPanelModal, setEditingPanelModal] = useState(false);
  const [assetManagerOpen, setAssetManagerOpen] = useState(false);

  const handleSavePanelModal = async (payload) => {
    const res = await fetch("/api/config/panel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await fetchConfig();
      setEditingPanelModal(false);
    }
  };

  const handleDeletePanelModal = async () => {
    if (!currentPanel) return;
    const res = await fetch("/api/config/panel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ panel_id: currentPanel.id, delete: true }),
    });
    if (res.ok) {
      setActivePanelId(null);
      await fetchConfig();
      setEditingPanelModal(false);
    }
  };

  const handleSaveTileModal = async (updatedTile) => {
    if (!currentPanel || editingTileIdx === null) return;
    const res = await fetch("/api/config/tile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ panel_id: currentPanel.id, tile_index: editingTileIdx, tile: updatedTile }),
    });
    if (res.ok) {
      await fetchConfig();
      setEditingTileIdx(null);
    }
  };

  const handleDeleteTileModal = async () => {
    if (!currentPanel || editingTileIdx === null) return;
    const res = await fetch("/api/config/tile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ panel_id: currentPanel.id, tile_index: editingTileIdx, tile: null }),
    });
    if (res.ok) {
      await fetchConfig();
      setEditingTileIdx(null);
    }
  };
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useEffect(() => {
    const onDown = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, new Array());
  const panelNavRef = useRef(null);

  // New Tile form state
  const [tileType, setTileType] = useState("toggle");
  const [tileEntity, setTileEntity] = useState("");
  const [tileName, setTileName] = useState("");
  const [tileIcon, setTileIcon] = useState("Power");
  const [tileImage, setTileImage] = useState("");
  const [tileOnImage, setTileOnImage] = useState("");
  const [tileOffImage, setTileOffImage] = useState("");
  const [tileCols, setTileCols] = useState(10);
  const [tileRows, setTileRows] = useState(10);

  // Widget-specific options
  const [tileOnColor, setTileOnColor] = useState("amber");
  const [tileOffColor, setTileOffColor] = useState("neutral");
  const [tileColor, setTileColor] = useState("sky");
  const [tileMin, setTileMin] = useState(0);
  const [tileMax, setTileMax] = useState(255);
  const [tileSubtitle, setTileSubtitle] = useState("Trigger");
  const [tileDomain, setTileDomain] = useState("scene");
  const [tileService, setTileService] = useState("turn_on");

  // Energy flow widget entities
  const [energyInputEntity, setEnergyInputEntity] = useState("");
  const [energyOutputEntity, setEnergyOutputEntity] = useState("");
  const [energySolarEntity, setEnergySolarEntity] = useState("");
  const [energyBatteryLevelEntity, setEnergyBatteryLevelEntity] = useState("");
  const [energyBatteryPowerEntity, setEnergyBatteryPowerEntity] = useState("");

  // Uploaded background images
  const [uploadedImages, setUploadedImages] = useState([]);

  const fetchConfig = async () => {
    const res = await fetch("/api/config");
    if (res.ok) {
      const data = await res.json();
      setConfig(data);
      if (data.panels?.length && !data.panels.some((p) => p.id === activePanelId)) {
        setActivePanelId(data.panels[0].id);
      }
    }
    const rawRes = await fetch("/api/config/raw");
    if (rawRes.ok) {
      const rawData = await rawRes.json();
      setRawYaml(rawData.raw_yaml ?? rawData.yaml ?? "");
    }
  };

  const fetchStates = async () => {
    const res = await fetch("/api/states");
    if (res.ok) {
      const data = await res.json();
      setEntities(data);
    }
  };

  const fetchImages = async () => {
    try {
      const res = await fetch("/api/images");
      if (res.ok) {
        const data = await res.json();
        setUploadedImages(data.images || []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchConfig();
    fetchStates();
    fetchImages();

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    let ws;
    let retryTimer;

    const connectWs = () => {
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        retryTimer = setTimeout(connectWs, 3000);
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "state_changed" && msg.entity_id && msg.new_state) {
            setEntities((prev) => ({
              ...prev,
              [msg.entity_id]: msg.new_state,
            }));
          }
        } catch {
          // ignore malformed messages
        }
      };
    };

    connectWs();
    return () => {
      clearTimeout(retryTimer);
      if (ws) ws.close();
    };
  }, []);

  const callService = async (domain, service, payload) => {
    const ids = Array.isArray(payload?.entity_id)
      ? payload.entity_id
      : payload?.entity_id
      ? [payload.entity_id]
      : [];

    if (ids.length > 0 && ["turn_on", "turn_off", "toggle"].includes(service)) {
      setEntities((prev) => {
        const next = { ...prev };
        for (const id of ids) {
          const cur = prev[id] || { entity_id: id, state: "off", attributes: {} };
          const wasOn = ["on", "open", "unlocked", "home", "active"].includes(cur.state);
          const nextOn = service === "turn_on" ? true : service === "turn_off" ? false : !wasOn;
          const nextAttrs = { ...(cur.attributes || {}) };
          if (payload.brightness !== undefined) nextAttrs.brightness = Number(payload.brightness);
          else if (nextOn && nextAttrs.brightness === undefined) nextAttrs.brightness = 255;
          if (payload.rgb_color !== undefined) nextAttrs.rgb_color = payload.rgb_color;
          next[id] = {
            ...cur,
            state: nextOn ? "on" : "off",
            attributes: nextAttrs,
          };
        }
        return next;
      });
    }

    await fetch(`/api/service/${domain}/${service}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  };

  const handleSaveYaml = async () => {
    setSaveMessage("Saving...");
    const res = await fetch("/api/config/raw", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw_yaml: rawYaml }),
    });
    if (res.ok) {
      setSaveMessage("Saved!");
      await fetchConfig();
      setTimeout(() => setSaveMessage(""), 2500);
    } else {
      const err = await res.json();
      setSaveMessage(`Error: ${typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail || "Invalid YAML")}`);
    }
  };

  const handleTypeChange = (nextType) => {
    setTileType(nextType);
    const meta = resolveWidget(nextType);
    setTileCols(meta.defaultCols || 1);
    setTileRows(meta.defaultRows || 1);
    if (nextType === "toggle") setTileIcon("Power");
    else if (nextType === "dimmer") setTileIcon("SunDim");
    else if (nextType === "rgb") setTileIcon("Palette");
    else if (nextType === "energy") setTileIcon("Zap");
    else if (nextType === "status") setTileIcon("Thermometer");
    else if (nextType === "action") setTileIcon("Zap");
  };

  const handleAddPanelSnippet = () => {
    if (!newPanelLabel.trim()) return;
    const id = newPanelLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const bgLine = newPanelImage ? `
    backgroundImage: ${newPanelImage}` : "";
    const colsLine = newPanelMaxCols !== "" ? `
    maxCols: ${Number(newPanelMaxCols)}` : "";
    const rowsLine = newPanelMaxRows !== "" ? `
    maxRows: ${Number(newPanelMaxRows)}` : "";
    const block = `
  - id: ${id || "panel"}
    label: ${newPanelLabel.trim()}
    icon: ${newPanelIcon || "LayoutGrid"}${bgLine}${colsLine}${rowsLine}
    tiles: []
`;
    if (rawYaml.includes("\nalerts:")) {
      setRawYaml(rawYaml.replace("\nalerts:", `${block}
alerts:`));
    } else {
      setRawYaml(`${rawYaml.trimEnd()}
${block}`);
    }
    setNewPanelLabel("");
    setNewPanelImage("");
    setNewPanelMaxCols("");
    setNewPanelMaxRows("");
  };

  const handleAddTileSnippet = () => {
    const targetPanel = config.panels?.find((p) => p.id === activePanelId) || config.panels?.[0];
    if (!targetPanel) return;

    const widgetMeta = resolveWidget(tileType);
    const friendlyName =
      tileName.trim() ||
      entities[tileEntity]?.attributes?.friendly_name ||
      tileEntity ||
      "New Tile";

    const snippet = widgetMeta.buildYamlSnippet({
      entityId: tileEntity.trim(),
      name: friendlyName,
      icon: tileIcon || "Power",
      cols: Number(tileCols) || 1,
      rows: Number(tileRows) || 1,
      onColor: tileOnColor,
      offColor: tileOffColor,
      color: tileColor,
      min: Number(tileMin),
      max: Number(tileMax),
      subtitle: tileSubtitle.trim(),
      domain: tileDomain.trim(),
      service: tileService.trim(),
      energyInputEntity: energyInputEntity.trim(),
      energyOutputEntity: energyOutputEntity.trim(),
      energySolarEntity: energySolarEntity.trim(),
      energyBatteryLevelEntity: energyBatteryLevelEntity.trim(),
      energyBatteryPowerEntity: energyBatteryPowerEntity.trim(),
      backgroundImage: tileImage,
      col: tileCol !== "" ? Number(tileCol) : undefined,
      row: tileRow !== "" ? Number(tileRow) : undefined,
      onImage: tileOnImage,
      offImage: tileOffImage,
    });

    const lines = rawYaml.split("\n");
    const panelIdx = lines.findIndex((l) => l.trim() === `- id: ${targetPanel.id}`);
    if (panelIdx !== -1) {
      let insertAt = lines.length;
      for (let i = panelIdx + 1; i < lines.length; i++) {
        if (lines[i].startsWith("  - id:") || lines[i].startsWith("alerts:")) {
          insertAt = i;
          break;
        }
        if (lines[i].trim() === "tiles: []") {
          lines[i] = "    tiles:";
          insertAt = i + 1;
          break;
        }
      }
      lines.splice(insertAt, 0, snippet);
      setRawYaml(lines.join("\n"));
    }

    setTileEntity("");
    setTileName("");
    setTileImage("");
  };

  const currentPanel =
    config.panels?.find((p) => p.id === activePanelId) || config.panels?.[0];

  const gridRef = useRef(null);
  const [measuredGridCols, setMeasuredGridCols] = useState(60);
  useEffect(() => {
    const updateCols = () => {
      if (!gridRef.current) return;
      if (currentPanel?.maxCols) {
        setMeasuredGridCols(Math.max(1, Math.round(Number(currentPanel.maxCols))));
        return;
      }
      const style = window.getComputedStyle(gridRef.current);
      const cols = style.gridTemplateColumns.split(" ").filter(Boolean).length;
      if (cols > 0) setMeasuredGridCols(cols);
    };
    updateCols();
    window.addEventListener("resize", updateCols);
    return () => window.removeEventListener("resize", updateCols);
  }, [currentPanel, showGridOverlay, isEditing]);


  const activeAlerts = (config.alerts || []).filter((rule) => {
    const ent = entities[rule.entityId];
    if (!ent) return false;
    if (rule.state !== undefined) {
      return String(ent.state).toLowerCase() === String(rule.state).toLowerCase();
    }
    const numVal = parseFloat(ent.state);
    if (!Number.isNaN(numVal)) {
      if (rule.above !== undefined && numVal > Number(rule.above)) return true;
      if (rule.below !== undefined && numVal < Number(rule.below)) return true;
    }
    return false;
  });

  const entityIds = Object.keys(entities).sort();

  return (
    <div
      style={
        currentPanel?.backgroundImage && !currentPanel?.maxCols && !currentPanel?.maxRows
          ? {
              backgroundImage: `linear-gradient(to bottom, rgba(10, 10, 12, 0.55), rgba(10, 10, 12, 0.78)), url('/api/images/files/${currentPanel.backgroundImage}')`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundAttachment: "fixed",
            }
          : undefined
      }
      className="min-h-screen bg-black text-neutral-100 pb-24 flex flex-col"
    >
      {/* Top Status & Live Alert Banners */}
      <header className="px-4 pt-3 pb-1 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-neutral-400">
          <span className="font-semibold tracking-wider uppercase text-neutral-300">
            HA-HUD
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
              }`}
            />
            {wsConnected ? "Live" : "Reconnecting"}
          </span>
            <HeaderMenu showGridOverlay={showGridOverlay} setShowGridOverlay={setShowGridOverlay} liveTileEdit={liveTileEdit} setLiveTileEdit={setLiveTileEdit} onOpenPanelEdit={() => setEditingPanelModal(true)} onOpenAssets={() => setAssetManagerOpen(true)} isEditing={isEditing} setIsEditing={setIsEditing} />
        </div>

        {activeAlerts.map((alert, idx) => (
          <div
            key={idx}
            className="w-full bg-rose-600/90 border border-rose-400/50 text-white px-4 py-2.5 rounded-xl flex items-center gap-2.5 shadow-lg animate-pulse"
          >
            <Icons.AlertTriangle className="w-5 h-5 shrink-0" />
            <span className="font-medium text-sm">{alert.message}</span>
          </div>
        ))}
      </header>

      {/* Main Content Area: Either Editor or Auto-Resizing Dense Tile Grid */}
      <main className="flex-1 p-4">
        {isEditing ? (
          <div className="max-w-4xl mx-auto flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-900 p-4 rounded-2xl border border-neutral-800">
              <div>
                <h1 className="text-lg font-semibold">Dashboard YAML Editor</h1>
                <p className="text-xs text-neutral-400">
                  Changes save directly to your persistent dashboard.yaml
                </p>
              </div>
              <div className="flex items-center gap-2">
                {saveMessage && (
                  <span className="text-xs text-sky-400 font-medium">{saveMessage}</span>
                )}
                <button
                  onClick={handleSaveYaml}
                  className="bg-sky-500 hover:bg-sky-400 text-neutral-950 font-semibold px-4 py-2 rounded-xl text-sm cursor-pointer"
                >
                  Save & Apply
                </button>
              </div>
            </div>

            {/* Quick Helpers for Panels & Tiles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Add Panel Helper */}
              <div className="bg-neutral-900 p-3.5 rounded-2xl border border-neutral-800 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-neutral-400 uppercase">+ Panel:</span>
                <input
                  value={newPanelLabel}
                  onChange={(e) => setNewPanelLabel(e.target.value)}
                  placeholder="Label (e.g. Garage)"
                  className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm flex-1 min-w-28"
                />
                <IconPicker
                  value={newPanelIcon}
                  onChange={setNewPanelIcon}
                  placeholder="Panel Icon"
                />
                <ImagePicker
                  label="Bg"
                  value={newPanelImage}
                  onChange={setNewPanelImage}
                  images={uploadedImages}
                  onUploaded={fetchImages}
                />
                <input type="number" min="1" max="200" value={newPanelMaxCols} onChange={(e) => setNewPanelMaxCols(e.target.value)} placeholder="Max Cols" className="w-24 bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs" />
                <input type="number" min="1" max="200" value={newPanelMaxRows} onChange={(e) => setNewPanelMaxRows(e.target.value)} placeholder="Max Rows" className="w-24 bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs" />
                <button
                  type="button"
                  onClick={handleAddPanelSnippet}
                  className="bg-neutral-800 hover:bg-neutral-700 px-3 py-1 rounded-lg text-sm cursor-pointer"
                >
                  Add
                </button>
              </div>

              {/* Add Tile Helper */}
              <div className="bg-neutral-900 p-3.5 rounded-2xl border border-neutral-800 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-neutral-400 uppercase">
                  + Tile ({currentPanel?.label || "Panel"}):
                </span>
                <select
                  value={tileType}
                  onChange={(e) => handleTypeChange(e.target.value)}
                  className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-sm"
                >
                  {WIDGET_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {WIDGET_REGISTRY[t].label}
                    </option>
                  ))}
                </select>
                <input
                  list="ha-entities"
                  value={tileEntity}
                  onChange={(e) => setTileEntity(e.target.value)}
                  placeholder={tileType === "energy" ? "Home load entity_id" : "entity_id"}
                  className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm flex-1 min-w-36"
                />
                <datalist id="ha-entities">
                  {entityIds.map((id) => (
                    <option key={id} value={id} />
                  ))}
                </datalist>
                <input
                  value={tileName}
                  onChange={(e) => setTileName(e.target.value)}
                  placeholder="Display Name"
                  className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm w-32"
                />
                <IconPicker
                  value={tileIcon}
                  onChange={setTileIcon}
                  placeholder="Tile Icon"
                />
                <ImagePicker
                  label="Bg"
                  value={tileImage}
                  onChange={setTileImage}
                  images={uploadedImages}
                  onUploaded={fetchImages}
                />
                <label className="flex items-center gap-1 text-xs text-neutral-400">
                  W
                  <input
                    type="number"
                    min="1"
                    max="4"
                    value={tileCols}
                    onChange={(e) => setTileCols(e.target.value)}
                    className="bg-neutral-950 border border-neutral-700 rounded-lg px-1.5 py-1 text-sm w-12 text-neutral-100"
                  />
                </label>
                <label className="flex items-center gap-1 text-xs text-neutral-400">
                  H
                  <input
                    type="number"
                    min="1"
                    max="4"
                    value={tileRows}
                    onChange={(e) => setTileRows(e.target.value)}
                    className="bg-neutral-950 border border-neutral-700 rounded-lg px-1.5 py-1 text-sm w-12 text-neutral-100"
                  />
                <input type="number" min="0" max="200" value={tileCol} onChange={(e) => setTileCol(e.target.value)} placeholder="Col" className="w-16 bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs" />
                <input type="number" min="0" max="200" value={tileRow} onChange={(e) => setTileRow(e.target.value)} placeholder="Row" className="w-16 bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs" />
                </label>

                {/* Widget-Specific Settings Row */}
                <div className="w-full flex flex-wrap items-center gap-2 pt-1.5 border-t border-neutral-800/80">
                  {tileType === "toggle" && (
                    <>
                      <ColorPicker label="On" value={tileOnColor} onChange={setTileOnColor} />
                      <ColorPicker label="Off" value={tileOffColor} onChange={setTileOffColor} />
                    <ImagePicker label="On Img" value={tileOnImage} onChange={setTileOnImage} images={uploadedImages} onUploaded={fetchImages} />
                    <ImagePicker label="Off Img" value={tileOffImage} onChange={setTileOffImage} images={uploadedImages} onUploaded={fetchImages} />
                    </>
                  )}

                  {tileType === "dimmer" && (
                    <>
                      <ColorPicker label="Color" value={tileColor} onChange={setTileColor} />
                      <input
                        type="number"
                        value={tileMin}
                        onChange={(e) => setTileMin(e.target.value)}
                        placeholder="Min"
                        title="Min value"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-sm w-16"
                      />
                      <input
                        type="number"
                        value={tileMax}
                        onChange={(e) => setTileMax(e.target.value)}
                        placeholder="Max"
                        title="Max value"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-sm w-16"
                      />
                    </>
                  )}

                  {tileType === "status" && (
                    <ColorPicker label="Default Color" value={tileColor} onChange={setTileColor} />
                  )}

                  {tileType === "energy" && (
                    <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        list="ha-entities"
                        value={energyInputEntity}
                        onChange={(e) => setEnergyInputEntity(e.target.value)}
                        placeholder="Input / Grid entity_id"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm"
                      />
                      <input
                        list="ha-entities"
                        value={energyOutputEntity}
                        onChange={(e) => setEnergyOutputEntity(e.target.value)}
                        placeholder="Output entity_id"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm"
                      />
                      <input
                        list="ha-entities"
                        value={energySolarEntity}
                        onChange={(e) => setEnergySolarEntity(e.target.value)}
                        placeholder="Solar entity_id (optional)"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm"
                      />
                      <input
                        list="ha-entities"
                        value={energyBatteryLevelEntity}
                        onChange={(e) => setEnergyBatteryLevelEntity(e.target.value)}
                        placeholder="Battery % entity_id (optional)"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm"
                      />
                      <input
                        list="ha-entities"
                        value={energyBatteryPowerEntity}
                        onChange={(e) => setEnergyBatteryPowerEntity(e.target.value)}
                        placeholder="Battery W entity_id (optional)"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm"
                      />
                    </div>
                  )}

                  {tileType === "action" && (
                    <>
                      <ColorPicker label="Color" value={tileColor} onChange={setTileColor} />
                      <input
                        type="text"
                        value={tileSubtitle}
                        onChange={(e) => setTileSubtitle(e.target.value)}
                        placeholder="Subtitle"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm w-28"
                      />
                      <input
                        type="text"
                        value={tileDomain}
                        onChange={(e) => setTileDomain(e.target.value)}
                        placeholder="domain (e.g. scene)"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm w-28"
                      />
                      <input
                        type="text"
                        value={tileService}
                        onChange={(e) => setTileService(e.target.value)}
                        placeholder="service (e.g. turn_on)"
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1 text-sm w-28"
                      />
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleAddTileSnippet}
                  className="bg-neutral-800 hover:bg-neutral-700 px-3 py-1 rounded-lg text-sm cursor-pointer ml-auto"
                >
                  + Append
                </button>
              </div>
            </div>

            <textarea
              value={rawYaml}
              onChange={(e) => setRawYaml(e.target.value)}
              rows={20}
              spellCheck={false}
              className="w-full font-mono text-sm bg-neutral-900 border border-neutral-800 rounded-2xl p-4 text-neutral-100 focus:outline-none focus:border-sky-500"
            />
          </div>
        ) : (
          <div
              style={
                currentPanel?.maxCols || currentPanel?.maxRows
                  ? {
                      width: currentPanel?.maxCols ? `calc(${Math.max(1, Math.round(Number(currentPanel.maxCols)))} * 0.85rem + ${Math.max(0, Math.round(Number(currentPanel.maxCols)) - 1)} * 0.375rem)` : undefined,
                      height: currentPanel?.maxRows ? `calc(${Math.max(1, Math.round(Number(currentPanel.maxRows)))} * 0.72rem + ${Math.max(0, Math.round(Number(currentPanel.maxRows)) - 1)} * 0.375rem)` : undefined,
                      ...(currentPanel?.backgroundImage
                        ? {
                            backgroundImage: `url('/api/images/files/${currentPanel.backgroundImage}')`,
                            backgroundSize: "contain",
                            backgroundPosition: "center",
                            backgroundRepeat: "no-repeat",
                          }
                        : {}),
                    }
                  : undefined
              }
              className="relative overflow-hidden bg-black"
            >
            <div style={{ gridTemplateColumns: currentPanel?.maxCols ? `repeat(${Math.max(1, Math.round(Number(currentPanel.maxCols)))}, 0.85rem)` : "repeat(auto-fill, minmax(0.85rem, 1fr))", gridAutoRows: "0.72rem", ...(currentPanel?.maxRows ? { gridTemplateRows: `repeat(${Math.max(1, Math.round(Number(currentPanel.maxRows)))}, 0.72rem)` } : {}) }} ref={gridRef} className="grid gap-1.5 grid-flow-dense">
            {(currentPanel?.tiles || []).map((tile, idx) => {
              const widgetMeta = resolveWidget(tile.type);
              const WidgetComponent = widgetMeta.component;
              const entity = tile.entityId ? entities[tile.entityId] : undefined;
              const spanStyle = {
                gridColumn: (() => {
                  const c = tile.position?.col ?? tile.col;
                  const w = Math.max(1, Math.round(Number(tile.dimensions?.cols ?? tile.cols ?? 10)));
                  return c != null && c !== "" ? `${Math.max(0, Math.round(Number(c))) + 1} / span ${w}` : `span ${w}`;
                })(),
                gridRow: (() => {
                  const r = tile.position?.row ?? tile.row;
                  const h = Math.max(1, Math.round(Number(tile.dimensions?.rows ?? tile.rows ?? 10)));
                  return r != null && r !== "" ? `${Math.max(0, Math.round(Number(r))) + 1} / span ${h}` : `span ${h}`;
                })(),
                ...(tile.backgroundImage
                  ? {
                      backgroundImage: `linear-gradient(to bottom, rgba(15, 18, 22, 0.42), rgba(12, 14, 18, 0.85)), url('/api/images/files/${tile.backgroundImage}')`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }
                  : {}),
              };

              if (liveTileEdit) {
                return (
                  <div
                    key={`${tile.entityId || tile.name}-${idx}`}
                    style={spanStyle}
                    onClickCapture={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setEditingTileIdx(idx);
                    }}
                    onPointerDownCapture={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setEditingTileIdx(idx);
                    }}
                    className="relative min-h-0 h-full cursor-pointer group rounded-2xl ring-2 ring-dashed ring-sky-400/75 hover:ring-sky-300"
                  >
                    <div className="pointer-events-none h-full">
                      <WidgetComponent
                        tile={tile}
                        entity={entity}
                        entities={entities}
                        callService={callService}
                        spanStyle={{}}
                      />
                    </div>
                    <span className="absolute -top-2 -right-2 bg-sky-500 text-neutral-950 p-1 rounded-full shadow-md opacity-90 group-hover:scale-110 transition-transform">
                      <Icons.Pencil className="w-3 h-3" />
                    </span>
                  </div>
                );
              }
              return (
                <WidgetComponent
                  key={`${tile.entityId || tile.name}-${idx}`}
                  tile={tile}
                  entity={entity}
                  entities={entities}
                  callService={callService}
                  spanStyle={spanStyle}
                />
              );
            })}
          </div>
              {showGridOverlay && (
                <GridOverlay
                  cols={measuredGridCols}
                  rows={Math.max(30, Number(currentPanel?.maxRows) || 45)}
                  onSelectCell={(c, r) => { setTileCol(String(c)); setTileRow(String(r)); setShowGridOverlay(false); setIsEditing(true); }}
                />
              )}
            </div>
        )}
      </main>

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-neutral-950/90 backdrop-blur-md border-t border-neutral-800/80 px-3 py-2.5 flex justify-center">
        <div className="flex items-center gap-1.5 w-full max-w-2xl">
          {(config?.panels || new Array()).length > 5 && (
            <button
              type="button"
              onClick={() => panelNavRef.current?.scrollBy({ left: -240, behavior: "smooth" })}
              className="p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 shrink-0 cursor-pointer"
              aria-label="Scroll panels left"
            >
              <Icons.ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <div
            ref={panelNavRef}
            className="flex items-center gap-2 overflow-x-auto flex-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(config?.panels || new Array()).map((panel) => {
              const IconComp = Icons[panel.icon] || Icons.LayoutGrid;
              const active = panel.id === activePanelId && !isEditing;
              return (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => {
                    setActivePanelId(panel.id);
                    setIsEditing(false);
                  }}
                  style={{ flex: (config?.panels || new Array()).length > 5 ? "0 0 calc(20% - 0.4rem)" : "1 1 0%" }}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-medium transition-all min-w-0 cursor-pointer ${
                    active
                      ? "bg-sky-500/20 text-sky-200 border border-sky-400/50 shadow-sm"
                      : "text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900 border border-transparent"
                  }`}
                >
                  <IconComp className="w-4 h-4 shrink-0" />
                  <span className="truncate">{panel.label}</span>
                </button>
              );
            })}
          </div>
          {(config?.panels || new Array()).length > 5 && (
            <button
              type="button"
              onClick={() => panelNavRef.current?.scrollBy({ left: 240, behavior: "smooth" })}
              className="p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 shrink-0 cursor-pointer"
              aria-label="Scroll panels right"
            >
              <Icons.ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </nav>
                  {assetManagerOpen && (
        <AssetManagerModal
          onClose={() => setAssetManagerOpen(false)}
          onAssetsChanged={async () => { if (typeof fetchImages === "function") await fetchImages(); await fetchConfig(); }}
        />
      )}
      {editingPanelModal && currentPanel && (
        <PanelEditModal
          panel={currentPanel}
          canDelete={(config?.panels || new Array()).length > 1}
          onSave={handleSavePanelModal}
          onDelete={handleDeletePanelModal}
          onCancel={() => setEditingPanelModal(false)}
        />
      )}
      {liveTileEdit && editingTileIdx !== null && currentPanel?.tiles?.[editingTileIdx] && (
        <TileEditModal
          tile={currentPanel.tiles[editingTileIdx]}
          entityIds={entityIds}
          onSave={handleSaveTileModal}
          onDelete={handleDeleteTileModal}
          onCancel={() => setEditingTileIdx(null)}
        />
      )}
    </div>
  );
}
