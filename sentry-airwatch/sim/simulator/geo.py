"""Small geodesy helpers for the simulator.

Flat-earth approximations are fine here: scenarios span a few km, and the
numbers only need to look realistic for the demo, not survey-grade.
"""

from __future__ import annotations

import math

_EARTH_R = 6_371_000.0  # metres


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    )
    return 2 * _EARTH_R * math.asin(math.sqrt(a))


def bearing_deg(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """True bearing from point 1 to point 2, degrees, 0 = north."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dl = math.radians(lon2 - lon1)
    y = math.sin(dl) * math.cos(p2)
    x = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


def offset_m(lat: float, lon: float, north_m: float, east_m: float
             ) -> tuple[float, float]:
    """Shift a lat/lon by metres north and east (flat-earth)."""
    dlat = north_m / _EARTH_R
    dlon = east_m / (_EARTH_R * math.cos(math.radians(lat)))
    return lat + math.degrees(dlat), lon + math.degrees(dlon)


def interp_position(waypoints, t: float):
    """Linearly interpolate (lat, lon, alt_m, speed_ms, heading_deg) at time t.

    `waypoints` is a list with .lat .lon .alt_m .t, assumed sorted by t.
    Returns None before the first waypoint or after the last.
    """
    if not waypoints or t < waypoints[0].t or t > waypoints[-1].t:
        return None
    for a, b in zip(waypoints, waypoints[1:]):
        if a.t <= t <= b.t:
            span = (b.t - a.t) or 1e-9
            f = (t - a.t) / span
            lat = a.lat + (b.lat - a.lat) * f
            lon = a.lon + (b.lon - a.lon) * f
            alt = a.alt_m + (b.alt_m - a.alt_m) * f
            dist = haversine_m(a.lat, a.lon, b.lat, b.lon)
            speed = dist / span
            heading = bearing_deg(a.lat, a.lon, b.lat, b.lon)
            return lat, lon, alt, speed, heading
    last = waypoints[-1]
    return last.lat, last.lon, last.alt_m, 0.0, 0.0
