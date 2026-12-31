# ha-hud

A FastAPI + React (Vite + Tailwind CSS) Home Assistant HUD deployed in the `home-assistant` Kubernetes namespace, with a persistent `zfs-san-rwx-retain` PVC, live browser YAML editing, custom image uploads, and modular frontend widgets.

## Key Features

* **High-Granularity Sub-Grid & Coordinate Locking:** Uses integer sub-grid sizing (`dimensions: { cols, rows }`, where `10 × 10` equals a standard tile) and optional 0-based coordinate locking (`position: { col, row }`) so tiles can either reflow dynamically or stay pinned to exact floorplan locations.
* **Bounded Floorplan & Background Images:** Upload custom named images directly in the browser (persisted to `/config/images` on the PVC). Set `maxCols` and `maxRows` on a panel to lock a static grid size and center a background image with preserved aspect ratio against a black backdrop.
* **Interactive Grid Coordinate Overlay:** Toggle **Grid Overlay** from the top-right `⋮` menu to display a 0-based coordinate ruler (`0,0`, `10,0`, `20,0`, etc.) over your live panel and click any cell to pre-fill `col` and `row` for the next tile.
* **State-Dependent Room Photos:** `toggle` tiles support `onImage` and `offImage` (or auto-dimming `backgroundImage`) to visually light up or dim room photos based on entity state.
* **Scrollable Bottom Panel Bar:** Displays up to 5 panel tabs evenly across the bottom navigation bar and automatically adds left/right scroll buttons when more than 5 panels are configured.
* **Real-Time Home Assistant Sync & Alerts:** Connects via WebSocket for instant entity state updates, optimistic dimmer/slider locking during fade transitions, and top-banner active alerts.

## Supported Widget Types (`dashboard.yaml`)

All tiles accept optional `dimensions: { cols, rows }`, `position: { col, row }`, and `backgroundImage`.

1. **`toggle` (Binary On/Off):**
   - `entityId`, `name`, `icon`, `onColor`, `offColor`, `onImage`, `offImage`, `onStates` (optional list), `domain`, `service`, `serviceData` (optional).
2. **`dimmer` (Range + Color Gradient):**
   - `entityId`, `name`, `icon`, `color`, `attribute` (default `brightness`), `min` (default `0`), `max` (default `255`).
   - Click or drag the slider to set brightness without fade-ramp bounce; click the icon badge to toggle on/off.
3. **`rgb` (Color Light + Wheel Popup):**
   - `entityId`, `name`, `icon`.
   - Tap to toggle on/off, or open the interactive color wheel, brightness slider, and light effects popup.
4. **`energy` (Solar & Power Flow):**
   - `name`, `homeEntity`, `inputEntity`, `outputEntity`, `solarEntity` (optional), `batteryLevelEntity` (optional), `batteryPowerEntity` (optional).
   - Displays animated directional power flow between solar, battery, grid, and home loads.
5. **`status` (Value Display + Range Check):**
   - `entityId`, `name`, `icon`, `unit` (optional override), `defaultColor`, `ranges` (list of `{ below, above, min, max, color }`).
6. **`action` (Static Push Button):**
   - `name`, `subtitle` (optional), `icon`, `color`, `domain`, `service`, `serviceData` (optional).

## Workflow

* **Initial Deploy:**
  ```bash
  kubectl apply -f k8s/
  ./deploy.sh
  ```
* **Live Browser Edits:** Open the top-right **`⋮`** menu and select **Edit Dashboard** (or **Grid Overlay**) to upload images, append panels/tiles, or edit `dashboard.yaml` directly and save to the PVC.
* **Dev Push (`./update.sh`):** Copies your local `./dashboard.yaml` straight into the running pod.
* **Permanent Release (`./deploy.sh`):** Pulls live pod `dashboard.yaml` edits back to `./dashboard.yaml`, builds and pushes `192.168.1.105:5000/ha-hud:latest`, applies `k8s/`, and restarts the deployment.

## Built With

This project was vibe-coded in collaboration with **Gemini** (Google AI), combining a FastAPI/WebSocket backend with a React + Tailwind CSS frontend for Home Assistant.

