"""Common detection format.

Every sensor adapter converts its native output into a `Detection` and
publishes it to the message bus on subject ``detections.<sensor_type>``.

This schema is the single contract between sensors and the rest of the
platform. It is deliberately permissive: some sensors (RF, acoustic,
camera) report only a bearing with no range, so `position` may be absent
and fusion must handle both bearing-only and full-position detections.
"""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Optional
from uuid import uuid4

from pydantic import BaseModel, Field


class SensorType(str, Enum):
    RADAR = "radar"
    RF = "rf"
    EO_IR = "eo_ir"
    ACOUSTIC = "acoustic"
    REMOTE_ID = "remote_id"


class ClassificationHint(str, Enum):
    DRONE = "drone"
    BIRD = "bird"
    AIRCRAFT = "aircraft"
    UNKNOWN = "unknown"


class Position(BaseModel):
    lat: float
    lon: float
    alt_m: float = 0.0


class Velocity(BaseModel):
    speed_ms: Optional[float] = None
    heading_deg: Optional[float] = None


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Detection(BaseModel):
    """A single observation from one sensor at one instant."""

    detection_id: str = Field(default_factory=lambda: str(uuid4()))
    sensor_id: str
    sensor_type: SensorType
    timestamp: datetime = Field(default_factory=_utcnow)

    # Full-position detections (radar, Remote ID) populate `position`.
    # Bearing-only detections (RF, acoustic, EO/IR) leave it null and set
    # `bearing_deg` (true bearing from the sensor, degrees, 0 = north).
    position: Optional[Position] = None
    bearing_deg: Optional[float] = None
    range_m: Optional[float] = None

    velocity: Velocity = Field(default_factory=Velocity)
    confidence: float = 0.0

    classification_hint: ClassificationHint = ClassificationHint.UNKNOWN
    drone_model_hint: Optional[str] = None

    # Remote ID and some RF sensors can locate the pilot/ground station.
    pilot_position: Optional[Position] = None
    remote_id: Optional[str] = None

    # Untouched native payload, kept for after-action review and debugging.
    raw: dict[str, Any] = Field(default_factory=dict)

    @property
    def is_bearing_only(self) -> bool:
        return self.position is None and self.bearing_deg is not None

    def subject(self) -> str:
        """NATS subject this detection is published on."""
        return f"detections.{self.sensor_type.value}"
