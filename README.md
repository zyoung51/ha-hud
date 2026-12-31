# ha-hud

A FastAPI + React (Vite + Tailwind CSS) Home Assistant HUD deployed in the `home-assistant` Kubernetes namespace, with a persistent `zfs-san-rwx-retain` PVC, live browser YAML editing, and modular frontend widgets.

## Supported Widget Types (`dashboard.yaml`)

1. **`toggle` (Binary On/Off):**
   - `entityId`, `name`, `icon`, `onColor`, `offColor`, `onStates` (optional list, defaults to `["on", "unlocked", "open", "armed_home", "armed_away"]`), `cols`, `rows`, `domain`, `service`, `serviceData` (optional).
2. **`dimmer` (Range + Color Gradient):**
   - `entityId`, `name`, `icon`, `color`, `attribute` (default `brightness`), `min` (default `0`), `max` (default `255`), `cols`, `rows`.
   - Drag or click anywhere along the tile to adjust brightness; click the icon badge to toggle on/off.
3. **`status` (Value Display + Range Check):**
   - `entityId`, `name`, `icon`, `unit` (optional override), `defaultColor`, `cols`, `rows`, `ranges` (list of `{ below, above, min, max, color }`).
4. **`action` (Static Push Button):**
   - `name`, `subtitle` (optional), `icon`, `color`, `cols`, `rows`, `domain`, `service`, `serviceData` (optional).

## Workflow

* **Initial Deploy:**
  ```bash
  kubectl apply -f k8s/
  ./deploy.sh
  ```
* **Live Browser Edits:** Tap **Edit** in the bottom navigation bar to add panels/tiles or edit `dashboard.yaml` directly and save to the PVC.
* **Dev Push (`./update.sh`):** Copies your local `./dashboard.yaml` straight into the running pod.
* **Permanent Release (`./deploy.sh`):** Pulls live pod `dashboard.yaml` edits back to `./dashboard.yaml`, builds and pushes `192.168.1.105:5000/ha-hud:latest`, applies `k8s/`, and restarts the deployment.
