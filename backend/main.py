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
