"""Unit tests for the simulator engine and geo helpers.

Seeded RNG makes the engine deterministic so we can assert on its output.
"""

from pathlib import Path

import pytest

from airwatch_shared.schema import SensorType
from simulator.engine import Engine
from simulator.geo import bearing_deg, haversine_m, interp_position
from simulator.models import Scenario

SCENARIOS = Path(__file__).parents[1] / "simulator" / "scenarios"


def load(name: str) -> Scenario:
    return Scenario.from_yaml((SCENARIOS / f"{name}.yaml").read_text())


# -- geo ---------------------------------------------------------------------

def test_bearing_cardinal_directions():
    # Due north and due east from the origin.
    assert bearing_deg(0, 0, 1, 0) == pytest.approx(0, abs=0.5)
    assert bearing_deg(0, 0, 0, 1) == pytest.approx(90, abs=0.5)


def test_haversine_known_distance():
    # ~111 km per degree of latitude.
    d = haversine_m(51.0, -0.6, 52.0, -0.6)
    assert d == pytest.approx(111_000, rel=0.01)


def test_interp_outside_window_is_none():
    wps = load("single_drone").objects[0].waypoints
    assert interp_position(wps, -5) is None
    assert interp_position(wps, 10_000) is None


# -- engine ------------------------------------------------------------------

def test_bearing_only_sensors_have_no_position():
    eng = Engine(load("single_drone"), seed=1)
    seen = {}
    for t in range(0, 180, 2):
        for d in eng.detections_at(t):
            seen.setdefault(d.sensor_type, d)
    # RF / acoustic / EO-IR are bearing-only.
    for st in (SensorType.RF, SensorType.ACOUSTIC, SensorType.EO_IR):
        if st in seen:
            assert seen[st].position is None
            assert seen[st].bearing_deg is not None
    # Radar gives a position.
    if SensorType.RADAR in seen:
        assert seen[SensorType.RADAR].position is not None


def test_remote_id_only_sees_cooperative_objects():
    # single_drone has no Remote ID broadcaster -> rid-01 never fires.
    eng = Engine(load("single_drone"), seed=2)
    for t in range(0, 190):
        for d in eng.detections_at(t):
            assert d.sensor_type != SensorType.REMOTE_ID

    # friendly_drone broadcasts a Remote ID -> rid-01 should see it.
    eng2 = Engine(load("friendly_drone"), seed=2)
    rid_hits = 0
    for t in range(0, 230):
        for d in eng2.detections_at(t):
            if d.sensor_type == SensorType.REMOTE_ID:
                rid_hits += 1
                assert d.remote_id == "FAA-ALLOW-7781"
                assert d.position is not None
    assert rid_hits > 0


def test_object_out_of_range_not_detected():
    eng = Engine(load("single_drone"), seed=3)
    # At t=0 the drone is ~5 km NE; the 3 km acoustic sensor should miss it.
    dets = []
    for t in range(0, 5):
        dets += [d for d in eng.detections_at(t)
                 if d.sensor_type == SensorType.ACOUSTIC]
    assert dets == []


def test_detection_probability_causes_misses():
    eng = Engine(load("single_drone"), seed=4)
    # Over the run, radar should miss at least some ticks (prob < 1.0).
    hits = 0
    ticks = 0
    for t in range(60, 180):  # window where drone is well in radar range
        ticks += 1
        if any(d.sensor_type == SensorType.RADAR for d in eng.detections_at(t)):
            hits += 1
    assert 0 < hits < ticks


def test_all_scenarios_load_and_produce_detections():
    for name in ("single_drone", "two_drones", "friendly_drone", "bird_flock"):
        eng = Engine(load(name), seed=5)
        total = sum(len(eng.detections_at(t))
                    for t in range(0, int(load(name).duration_s)))
        assert total > 0, f"{name} produced no detections"
