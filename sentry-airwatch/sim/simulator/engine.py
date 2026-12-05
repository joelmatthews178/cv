"""Scenario playback engine.

Given a `Scenario` and a simulation time `t`, produces the `Detection`
messages the sensors would emit at that instant, including:

  * detection probability (missed detections)
  * position noise for position sensors (radar, remote_id)
  * bearing noise for bearing-only sensors (rf, acoustic, eo_ir)
  * Remote ID only reporting objects that broadcast an ID
  * random false alarms

The engine is pure and deterministic given its RNG, so tests can seed it
and assert on the output.
"""

from __future__ import annotations

import random
from typing import Iterable

from airwatch_shared.schema import (
    ClassificationHint,
    Detection,
    Position,
    SensorType,
    Velocity,
)

from simulator.geo import (
    bearing_deg,
    haversine_m,
    interp_position,
    offset_m,
)
from simulator.models import MovingObject, Scenario, SensorSpec

_POSITION_SENSORS = {SensorType.RADAR, SensorType.REMOTE_ID}


class Engine:
    def __init__(self, scenario: Scenario, seed: int | None = None) -> None:
        self.scenario = scenario
        self.rng = random.Random(seed)

    # -- per-tick production -------------------------------------------------

    def detections_at(self, t: float) -> list[Detection]:
        out: list[Detection] = []
        live = self._live_objects(t)
        for sensor in self.scenario.sensors:
            for obj, state in live:
                det = self._maybe_detect(sensor, obj, state)
                if det is not None:
                    out.append(det)
            out.extend(self._false_alarms(sensor))
        return out

    # -- helpers -------------------------------------------------------------

    def _live_objects(self, t: float):
        live = []
        for obj in self.scenario.objects:
            state = interp_position(obj.waypoints, t)
            if state is not None:
                live.append((obj, state))
        return live

    def _maybe_detect(
        self, sensor: SensorSpec, obj: MovingObject, state
    ) -> Detection | None:
        lat, lon, alt, speed, heading = state

        # remote_id sensors only see cooperative (Remote ID) broadcasters.
        if sensor.requires_remote_id and not obj.remote_id:
            return None

        dist = haversine_m(sensor.lat, sensor.lon, lat, lon)
        if dist > sensor.range_m:
            return None
        if self.rng.random() > sensor.detection_prob:
            return None  # missed detection

        classification = self._classify(sensor, obj)
        confidence = self._confidence(sensor, obj, dist)

        if sensor.type in _POSITION_SENSORS:
            return self._position_detection(
                sensor, obj, lat, lon, alt, speed, heading,
                classification, confidence, dist,
            )
        return self._bearing_detection(
            sensor, obj, lat, lon, speed, heading,
            classification, confidence, dist,
        )

    def _position_detection(
        self, sensor, obj, lat, lon, alt, speed, heading,
        classification, confidence, dist,
    ) -> Detection:
        n = self.rng.gauss(0, sensor.position_noise_m)
        e = self.rng.gauss(0, sensor.position_noise_m)
        nlat, nlon = offset_m(lat, lon, n, e)

        pilot = None
        remote_id = None
        if sensor.type == SensorType.REMOTE_ID and obj.remote_id:
            remote_id = obj.remote_id
            if obj.pilot_lat is not None and obj.pilot_lon is not None:
                pilot = Position(lat=obj.pilot_lat, lon=obj.pilot_lon)

        return Detection(
            sensor_id=sensor.id,
            sensor_type=sensor.type,
            position=Position(lat=nlat, lon=nlon, alt_m=alt),
            range_m=dist,
            velocity=Velocity(speed_ms=speed, heading_deg=heading),
            confidence=confidence,
            classification_hint=classification,
            drone_model_hint=obj.drone_model_hint,
            remote_id=remote_id,
            pilot_position=pilot,
            raw={"object_id": obj.id, "true_lat": lat, "true_lon": lon},
        )

    def _bearing_detection(
        self, sensor, obj, lat, lon, speed, heading,
        classification, confidence, dist,
    ) -> Detection:
        true_brg = bearing_deg(sensor.lat, sensor.lon, lat, lon)
        noisy = (true_brg + self.rng.gauss(0, sensor.bearing_noise_deg)) % 360.0
        return Detection(
            sensor_id=sensor.id,
            sensor_type=sensor.type,
            position=None,
            bearing_deg=noisy,
            range_m=None,
            velocity=Velocity(speed_ms=None, heading_deg=None),
            confidence=confidence,
            classification_hint=classification,
            drone_model_hint=obj.drone_model_hint,
            raw={"object_id": obj.id, "true_bearing_deg": true_brg},
        )

    def _classify(self, sensor: SensorSpec, obj: MovingObject
                  ) -> ClassificationHint:
        # Occasionally a sensor mis-hints; Remote ID is always confident.
        if sensor.type == SensorType.REMOTE_ID and obj.remote_id:
            return ClassificationHint.DRONE
        if self.rng.random() < 0.1:
            return ClassificationHint.UNKNOWN
        return obj.classification

    def _confidence(self, sensor: SensorSpec, obj: MovingObject,
                    dist: float) -> float:
        # Confidence falls off with range; Remote ID is near-certain.
        if sensor.type == SensorType.REMOTE_ID and obj.remote_id:
            return 0.98
        frac = max(0.0, 1.0 - dist / max(sensor.range_m, 1.0))
        base = 0.4 + 0.5 * frac
        return round(min(0.99, base + self.rng.uniform(-0.05, 0.05)), 3)

    def _false_alarms(self, sensor: SensorSpec) -> Iterable[Detection]:
        fa = self.scenario.false_alarms
        if fa.rate_per_min <= 0:
            return []
        # Remote ID receivers decode a broadcast identifier; they cannot
        # produce a phantom contact, so they never raise false alarms.
        if sensor.type == SensorType.REMOTE_ID or sensor.requires_remote_id:
            return []
        if fa.sensor_ids and sensor.id not in fa.sensor_ids:
            return []
        per_tick = (fa.rate_per_min / 60.0) * self.scenario.tick_s
        if self.rng.random() > per_tick:
            return []
        # A spurious contact somewhere in the sensor's coverage.
        brg = self.rng.uniform(0, 360)
        rng = self.rng.uniform(0.2, 1.0) * sensor.range_m
        import math

        n = rng * math.cos(math.radians(brg))
        e = rng * math.sin(math.radians(brg))
        flat, flon = offset_m(sensor.lat, sensor.lon, n, e)
        if sensor.type in _POSITION_SENSORS:
            det = Detection(
                sensor_id=sensor.id,
                sensor_type=sensor.type,
                position=Position(lat=flat, lon=flon, alt_m=50.0),
                range_m=rng,
                confidence=self.rng.uniform(0.2, 0.45),
                classification_hint=ClassificationHint.UNKNOWN,
                raw={"false_alarm": True},
            )
        else:
            det = Detection(
                sensor_id=sensor.id,
                sensor_type=sensor.type,
                bearing_deg=brg,
                confidence=self.rng.uniform(0.2, 0.45),
                classification_hint=ClassificationHint.UNKNOWN,
                raw={"false_alarm": True},
            )
        return [det]
