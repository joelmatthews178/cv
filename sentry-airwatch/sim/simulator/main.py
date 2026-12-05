"""Simulator service: FastAPI control panel + NATS publisher.

Endpoints
  GET  /healthz              liveness
  GET  /scenarios           list available scenario names
  GET  /status              current runner state
  POST /load/{name}         load a scenario (stops any running one)
  POST /start               begin/resume publishing detections
  POST /pause               pause publishing
  POST /reset               rewind to t=0
  POST /speed/{factor}      set playback speed (0.1 .. 50)
  GET  /                    minimal HTML control panel
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse

from airwatch_shared.bus import Bus

from simulator.runner import SimRunner

SCENARIOS_DIR = Path(__file__).parent / "scenarios"
NATS_URL = os.getenv("NATS_URL", "nats://localhost:4222")
SIM_SEED = os.getenv("SIM_SEED")

bus = Bus(NATS_URL)
runner = SimRunner(
    bus,
    SCENARIOS_DIR,
    seed=int(SIM_SEED) if SIM_SEED else None,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await bus.connect()
    yield
    await runner.pause()
    await bus.close()


app = FastAPI(title="AirWatch Simulator", lifespan=lifespan)


@app.get("/healthz")
async def healthz():
    return {"ok": True}


@app.get("/scenarios")
async def scenarios():
    return {"scenarios": runner.list_scenarios()}


@app.get("/status")
async def status():
    s = runner.state
    return {
        "scenario": s.scenario_name,
        "running": s.running,
        "speed": s.speed,
        "sim_time_s": s.sim_time_s,
        "duration_s": s.duration_s,
        "published": s.published,
    }


@app.post("/load/{name}")
async def load(name: str):
    try:
        await runner.load(name)
    except FileNotFoundError:
        raise HTTPException(404, f"scenario '{name}' not found")
    return await status()


@app.post("/start")
async def start():
    try:
        await runner.start()
    except RuntimeError as exc:
        raise HTTPException(409, str(exc))
    return await status()


@app.post("/pause")
async def pause():
    await runner.pause()
    return await status()


@app.post("/reset")
async def reset():
    await runner.reset()
    return await status()


@app.post("/speed/{factor}")
async def speed(factor: float):
    runner.set_speed(factor)
    return await status()


@app.get("/", response_class=HTMLResponse)
async def panel():
    return _PANEL_HTML


_PANEL_HTML = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AirWatch Simulator</title>
<style>
  body{font-family:system-ui,sans-serif;background:#0b0f14;color:#e6edf3;margin:0;padding:24px}
  h1{font-size:18px;font-weight:600}
  .card{background:#111822;border:1px solid #1e2a38;border-radius:10px;padding:16px;max-width:520px}
  button{background:#1f6feb;color:#fff;border:0;border-radius:6px;padding:8px 14px;margin:4px 4px 4px 0;cursor:pointer}
  button.ghost{background:#21313f}
  select,input{background:#0b0f14;color:#e6edf3;border:1px solid #30363d;border-radius:6px;padding:7px}
  pre{background:#0b0f14;border:1px solid #1e2a38;border-radius:6px;padding:12px;overflow:auto}
  .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}
</style></head>
<body>
<div class="card">
  <h1>AirWatch Simulator</h1>
  <div class="row">
    <select id="scenario"></select>
    <button onclick="load()">Load</button>
  </div>
  <div class="row">
    <button onclick="call('start')">Start</button>
    <button class="ghost" onclick="call('pause')">Pause</button>
    <button class="ghost" onclick="call('reset')">Reset</button>
  </div>
  <div class="row">
    Speed <input id="speed" type="number" value="1" min="0.1" max="50" step="0.5" style="width:70px">
    <button class="ghost" onclick="setSpeed()">Set</button>
  </div>
  <pre id="status">loading…</pre>
</div>
<script>
async function j(method,path){const r=await fetch(path,{method});return r.json();}
async function refresh(){document.getElementById('status').textContent=
  JSON.stringify(await j('GET','/status'),null,2);}
async function call(a){await j('POST','/'+a);refresh();}
async function load(){await j('POST','/load/'+document.getElementById('scenario').value);refresh();}
async function setSpeed(){await j('POST','/speed/'+document.getElementById('speed').value);refresh();}
async function init(){const d=await j('GET','/scenarios');
  document.getElementById('scenario').innerHTML=
    d.scenarios.map(s=>`<option>${s}</option>`).join('');refresh();}
init();setInterval(refresh,1000);
</script>
</body></html>"""
