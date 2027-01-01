import io, zipfile
from fastapi.responses import StreamingResponse
import re
import asyncio
import json
import os
import shutil
from contextlib import asynccontextmanager

import httpx
import websockets
import yaml
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

HA_URL = os.getenv("HA_URL", "http://homeassistant-service:8123").rstrip("/")
HA_WS_URL = HA_URL.replace("http://", "ws://").replace("https://", "wss://") + "/api/websocket"
HA_TOKEN = os.getenv("HA_TOKEN", "")

DEFAULT_CONFIG_PATH = "/app/dashboard.yaml"
DASHBOARD_CONFIG_PATH = os.getenv("DASHBOARD_CONFIG_PATH", "/app/config/dashboard.yaml")

connected_browsers: set[WebSocket] = set()


def ensure_config_exists() -> None:
    os.makedirs(os.path.dirname(DASHBOARD_CONFIG_PATH), exist_ok=True)
    if not os.path.exists(DASHBOARD_CONFIG_PATH) and os.path.exists(DEFAULT_CONFIG_PATH):
        shutil.copyfile(DEFAULT_CONFIG_PATH, DASHBOARD_CONFIG_PATH)


async def listen_to_ha() -> None:
    while True:
        try:
            async with websockets.connect(HA_WS_URL) as ws:
                msg = json.loads(await ws.recv())
                if msg.get("type") == "auth_required":
                    await ws.send(json.dumps({"type": "auth", "access_token": HA_TOKEN}))

                auth_resp = json.loads(await ws.recv())
                if auth_resp.get("type") == "auth_ok":
                    await ws.send(
                        json.dumps(
                            {
                                "id": 1,
                                "type": "subscribe_events",
                                "event_type": "state_changed",
                            }
                        )
                    )

                async for raw_msg in ws:
                    data = json.loads(raw_msg)
                    if data.get("type") == "event":
                        event_data = data.get("event", {}).get("data", {})
                        new_state = event_data.get("new_state") or {}
                        payload = json.dumps(
                            {
                                "entity_id": event_data.get("entity_id"),
                                "new_state": new_state.get("state"),
                                "attributes": new_state.get("attributes", {}),
                            }
                        )
                        for browser in list(connected_browsers):
                            try:
                                await browser.send_text(payload)
                            except Exception:
                                connected_browsers.discard(browser)
        except Exception as exc:
            print(f"HA WebSocket disconnected ({exc}), retrying in 5s...")
            await asyncio.sleep(5)


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_config_exists()
    task = asyncio.create_task(listen_to_ha())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)


@app.get("/api/states")
async def get_initial_states():
    headers = {"Authorization": f"Bearer {HA_TOKEN}"}
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(f"{HA_URL}/api/states", headers=headers)
        resp.raise_for_status()
        return {item["entity_id"]: item for item in resp.json()}


@app.post("/api/service/{domain}/{service}")
async def call_ha_service(domain: str, service: str, payload: dict):
    headers = {
        "Authorization": f"Bearer {HA_TOKEN}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            f"{HA_URL}/api/services/{domain}/{service}",
            headers=headers,
            json=payload,
        )
        content_type = resp.headers.get("content-type", "")
        body = resp.json() if "application/json" in content_type and resp.content else resp.text
        if not resp.is_success:
            raise HTTPException(status_code=resp.status_code, detail=body)
        return {"status": resp.status_code, "data": body}


@app.get("/api/config")
async def get_dashboard_config():
    ensure_config_exists()
    with open(DASHBOARD_CONFIG_PATH, "r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {"panels": []}


@app.get("/api/config/raw")
async def get_raw_config():
    ensure_config_exists()
    with open(DASHBOARD_CONFIG_PATH, "r", encoding="utf-8") as f:
        return {"raw_yaml": f.read()}


@app.post("/api/images/bulk")
async def upload_images_bulk(files: list[UploadFile] = File(...)):
    os.makedirs(IMAGES_DIR, exist_ok=True)
    allowed = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
    saved = []
    for f in files:
        ext = os.path.splitext(f.filename or "")[1].lower()
        if ext not in allowed:
            continue
        base = os.path.splitext(f.filename or "image")[0]
        safe_base = re.sub(r"[^a-zA-Z0-9_-]+", "-", base).strip("-").lower() or "image"
        fn = f"{safe_base}{ext}"
        with open(os.path.join(IMAGES_DIR, fn), "wb") as out:
            out.write(await f.read())
        saved.append(fn)
    return {"uploaded": saved}

@app.get("/api/images/download")
async def download_images_zip(files: str = ""):
    os.makedirs(IMAGES_DIR, exist_ok=True)
    allowed = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
    requested = {os.path.basename(x.strip()) for x in files.split(",") if x.strip()} if files else None
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for fn in sorted(os.listdir(IMAGES_DIR)):
            if requested and fn not in requested:
                continue
            full = os.path.join(IMAGES_DIR, fn)
            if os.path.isfile(full) and os.path.splitext(fn)[1].lower() in allowed:
                zf.write(full, arcname=fn)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": "attachment; filename=ha-hud-assets.zip"},
    )

class ImageRenamePayload(BaseModel):
    old_name: str
    new_name: str

@app.post("/api/images/rename")
async def rename_image(payload: ImageRenamePayload):
    old_safe = os.path.basename(payload.old_name)
    old_path = os.path.join(IMAGES_DIR, old_safe)
    if not os.path.isfile(old_path):
        raise HTTPException(status_code=404, detail="Original image not found")

    orig_ext = os.path.splitext(old_safe)[1].lower()
    raw_base = os.path.splitext(payload.new_name.strip())[0] if payload.new_name.strip().lower().endswith(orig_ext) else payload.new_name.strip()
    safe_base = re.sub(r"[^a-zA-Z0-9_-]+", "-", raw_base).strip("-").lower()
    if not safe_base:
        raise HTTPException(status_code=400, detail="Invalid new filename")

    new_safe = f"{safe_base}{orig_ext}"
    if new_safe == old_safe:
        return {"status": "ok", "filename": old_safe, "updated_refs": 0}

    new_path = os.path.join(IMAGES_DIR, new_safe)
    if os.path.exists(new_path):
        raise HTTPException(status_code=409, detail="An image with that name already exists")

    os.rename(old_path, new_path)

    ensure_config_exists()
    with open(DASHBOARD_CONFIG_PATH, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f) or {"panels": []}

    updated_refs = 0
    for pnl in data.get("panels", []):
        if pnl.get("backgroundImage") == old_safe:
            pnl["backgroundImage"] = new_safe
            updated_refs += 1
        for tile in pnl.get("tiles", []):
            for key in ("backgroundImage", "onImage", "offImage"):
                if tile.get(key) == old_safe:
                    tile[key] = new_safe
                    updated_refs += 1

    if updated_refs > 0:
        with open(DASHBOARD_CONFIG_PATH, "w", encoding="utf-8") as f:
            yaml.safe_dump(data, f, sort_keys=False, allow_unicode=True)

    return {"status": "ok", "filename": new_safe, "updated_refs": updated_refs}

@app.delete("/api/images/{filename}")
async def delete_image(filename: str):
    safe = os.path.basename(filename)
    full = os.path.join(IMAGES_DIR, safe)
    if not os.path.isfile(full):
        raise HTTPException(status_code=404, detail="Image not found")
    os.remove(full)
    return {"status": "ok", "deleted": safe}

class PanelUpdatePayload(BaseModel):
    panel_id: str
    label: str | None = None
    icon: str | None = None
    backgroundImage: str | None = None
    maxCols: int | None = None
    maxRows: int | None = None
    delete: bool = False

@app.post("/api/config/panel")
async def update_single_panel(payload: PanelUpdatePayload):
    ensure_config_exists()
    with open(DASHBOARD_CONFIG_PATH, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f) or {"panels": []}

    panels = data.get("panels", [])
    idx = next((i for i, pnl in enumerate(panels) if pnl.get("id") == payload.panel_id), None)
    if idx is None:
        raise HTTPException(status_code=404, detail="Panel not found")

    if payload.delete:
        panels.pop(idx)
    else:
        pnl = panels[idx]
        if payload.label is not None and payload.label.strip():
            pnl["label"] = payload.label.strip()
        if payload.icon is not None and payload.icon.strip():
            pnl["icon"] = payload.icon.strip()
        if payload.backgroundImage:
            pnl["backgroundImage"] = payload.backgroundImage
        else:
            pnl.pop("backgroundImage", None)
        if payload.maxCols is not None and payload.maxCols > 0:
            pnl["maxCols"] = int(payload.maxCols)
        else:
            pnl.pop("maxCols", None)
        if payload.maxRows is not None and payload.maxRows > 0:
            pnl["maxRows"] = int(payload.maxRows)
        else:
            pnl.pop("maxRows", None)

    with open(DASHBOARD_CONFIG_PATH, "w", encoding="utf-8") as f:
        yaml.safe_dump(data, f, sort_keys=False, allow_unicode=True)

    return {"status": "ok"}

class TileUpdatePayload(BaseModel):
    panel_id: str
    tile_index: int
    tile: dict | None = None


@app.post("/api/config/tile")
async def update_single_tile(payload: TileUpdatePayload):
    ensure_config_exists()
    with open(DASHBOARD_CONFIG_PATH, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f) or {"panels": []}

    panels = data.get("panels", [])
    target = next((pnl for pnl in panels if pnl.get("id") == payload.panel_id), None)
    if target is None or not isinstance(target.get("tiles"), list):
        raise HTTPException(status_code=404, detail="Panel not found")

    if payload.tile_index < 0 or payload.tile_index >= len(target["tiles"]):
        raise HTTPException(status_code=400, detail="Invalid tile index")

    if payload.tile is None:
        target["tiles"].pop(payload.tile_index)
    else:
        target["tiles"][payload.tile_index] = payload.tile

    with open(DASHBOARD_CONFIG_PATH, "w", encoding="utf-8") as f:
        yaml.safe_dump(data, f, sort_keys=False, allow_unicode=True)

    return {"status": "ok"}


class RawYamlPayload(BaseModel):
    raw_yaml: str


@app.post("/api/config/raw")
async def save_raw_config(payload: RawYamlPayload):
    try:
        parsed = yaml.safe_load(payload.raw_yaml)
        if not isinstance(parsed, dict) or not isinstance(parsed.get("panels"), list):
            raise ValueError("YAML must contain a top-level 'panels:' list.")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid YAML: {exc}")

    ensure_config_exists()
    with open(DASHBOARD_CONFIG_PATH, "w", encoding="utf-8") as f:
        f.write(payload.raw_yaml)

    return {"status": "saved", "config": parsed}


@app.websocket("/ws")
async def browser_ws(websocket: WebSocket):
    await websocket.accept()
    connected_browsers.add(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        connected_browsers.discard(websocket)


IMAGES_DIR = os.path.join(os.path.dirname(DASHBOARD_CONFIG_PATH), "images")
os.makedirs(IMAGES_DIR, exist_ok=True)
app.mount("/api/images/files", StaticFiles(directory=IMAGES_DIR), name="uploaded_images")

@app.get("/api/images")
async def list_images():
    os.makedirs(IMAGES_DIR, exist_ok=True)
    allowed = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
    files = sorted(
        f for f in os.listdir(IMAGES_DIR)
        if os.path.isfile(os.path.join(IMAGES_DIR, f)) and os.path.splitext(f)[1].lower() in allowed
    )
    return {"images": files}

@app.post("/api/images")
async def upload_image(file: UploadFile = File(...), name: str = Form("")):
    os.makedirs(IMAGES_DIR, exist_ok=True)
    orig_ext = os.path.splitext(file.filename or "")[1].lower()
    if orig_ext not in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
        raise HTTPException(status_code=400, detail="Unsupported image type. Use jpg, png, webp, or gif.")
    base = name.strip() or os.path.splitext(file.filename or "image")[0]
    safe_base = re.sub(r"[^a-zA-Z0-9_-]+", "-", base).strip("-").lower() or "image"
    filename = f"{safe_base}{orig_ext}"
    dest = os.path.join(IMAGES_DIR, filename)
    content = await file.read()
    with open(dest, "wb") as f:
        f.write(content)
    return {"filename": filename, "url": f"/api/images/files/{filename}"}

if os.path.isdir("static"):

    app.mount("/", StaticFiles(directory="static", html=True), name="static")
