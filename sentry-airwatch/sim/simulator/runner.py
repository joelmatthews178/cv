"""Runtime that plays a scenario and publishes detections to the bus.

Holds the mutable simulation state (which scenario, current time, running,
speed) and exposes start/pause/reset/speed controls for the API. The actual
detection production is delegated to the pure `Engine`.
"""

from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from pathlib import Path

from airwatch_shared.bus import Bus

from simulator.engine import Engine
from simulator.models import Scenario

log = logging.getLogger("simulator.runner")


@dataclass
class RunnerState:
    scenario_name: str | None = None
    running: bool = False
    speed: float = 1.0
    sim_time_s: float = 0.0
    duration_s: float = 0.0
    published: int = 0


class SimRunner:
    def __init__(self, bus: Bus, scenarios_dir: Path, seed: int | None = None):
        self.bus = bus
        self.scenarios_dir = scenarios_dir
        self.seed = seed
        self.state = RunnerState()
        self._engine: Engine | None = None
        self._scenario: Scenario | None = None
        self._task: asyncio.Task | None = None
        self._lock = asyncio.Lock()

    # -- discovery -----------------------------------------------------------

    def list_scenarios(self) -> list[str]:
        return sorted(p.stem for p in self.scenarios_dir.glob("*.yaml"))

    # -- control -------------------------------------------------------------

    async def load(self, name: str) -> None:
        path = self.scenarios_dir / f"{name}.yaml"
        if not path.exists():
            raise FileNotFoundError(name)
        async with self._lock:
            await self._stop_task()
            self._scenario = Scenario.from_yaml(path.read_text())
            self._engine = Engine(self._scenario, seed=self.seed)
            self.state = RunnerState(
                scenario_name=name,
                duration_s=self._scenario.duration_s,
            )

    async def start(self) -> None:
        if self._scenario is None:
            raise RuntimeError("no scenario loaded")
        async with self._lock:
            if self.state.running:
                return
            self.state.running = True
            self._task = asyncio.create_task(self._loop())

    async def pause(self) -> None:
        async with self._lock:
            self.state.running = False
            await self._stop_task()

    async def reset(self) -> None:
        async with self._lock:
            await self._stop_task()
            self.state.running = False
            self.state.sim_time_s = 0.0
            self.state.published = 0
            if self._scenario is not None:
                self._engine = Engine(self._scenario, seed=self.seed)

    def set_speed(self, speed: float) -> None:
        self.state.speed = max(0.1, min(50.0, speed))

    async def _stop_task(self) -> None:
        if self._task and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        self._task = None

    # -- loop ----------------------------------------------------------------

    async def _loop(self) -> None:
        assert self._engine and self._scenario
        tick = self._scenario.tick_s
        try:
            while self.state.sim_time_s <= self.state.duration_s:
                dets = self._engine.detections_at(self.state.sim_time_s)
                for det in dets:
                    await self.bus.publish_model(det.subject(), det)
                    self.state.published += 1
                self.state.sim_time_s = round(self.state.sim_time_s + tick, 3)
                await asyncio.sleep(tick / self.state.speed)
            self.state.running = False
            log.info("scenario %s complete", self.state.scenario_name)
        except asyncio.CancelledError:
            raise
        except Exception:  # pragma: no cover - defensive
            log.exception("simulator loop failed")
            self.state.running = False
