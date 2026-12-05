"""Scenario definition models for the simulator.

A scenario describes a site, its sensors, the moving objects (drones, birds,
friendly drones) and the noise/false-alarm behaviour. The engine plays it
back and publishes `Detection` messages as if real sensors produced them.
"""

from __future__ import annotations

from typing import Optional

import yaml
from pydantic import BaseModel, Field

from airwatch_shared.schema import ClassificationHint, SensorType


class Site(BaseModel):
    name: str
    lat: float
    lon: float
    center_alt_m: float = 0.0


class SensorSpec(BaseModel):
    id: str
    type: SensorType
    lat: float
    lon: float
    range_m: float = 5000.0
    # Probability the sensor reports an in-range object on a given tick.
    detection_prob: float = 0.9
    # Position sensors (radar, remote_id) use position_noise_m.
    position_noise_m: float = 15.0
    # Bearing sensors (rf, acoustic, eo_ir) use bearing_noise_deg.
    bearing_noise_deg: float = 3.0
    # remote_id only sees objects that broadcast a Remote ID.
    requires_remote_id: bool = False


class Waypoint(BaseModel):
    lat: float
    lon: float
    alt_m: float = 100.0
    t: float  # seconds into the scenario


class MovingObject(BaseModel):
    id: str
    # drone | bird | friendly_drone — drives classification and Remote ID.
    kind: str = "drone"
    classification: ClassificationHint = ClassificationHint.DRONE
    remote_id: Optional[str] = None
    drone_model_hint: Optional[str] = None
    waypoints: list[Waypoint]
    # Optional fixed ground-station/pilot position for friendly drones.
    pilot_lat: Optional[float] = None
    pilot_lon: Optional[float] = None


class FalseAlarms(BaseModel):
    rate_per_min: float = 0.0
    # Which sensor ids may raise false alarms (default: all).
    sensor_ids: list[str] = Field(default_factory=list)


class Scenario(BaseModel):
    name: str
    description: str = ""
    site: Site
    sensors: list[SensorSpec]
    objects: list[MovingObject] = Field(default_factory=list)
    false_alarms: FalseAlarms = Field(default_factory=FalseAlarms)
    duration_s: float = 200.0
    # Simulation tick in seconds of scenario time.
    tick_s: float = 1.0

    @classmethod
    def from_yaml(cls, text: str) -> "Scenario":
        return cls.model_validate(yaml.safe_load(text))
