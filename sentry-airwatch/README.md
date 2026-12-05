# Sentry AirWatch — Phase 0 Demo

A **sensor-agnostic drone detection and alerting platform**. AirWatch takes in
detections from many sensor types, fuses them into one track per object,
classifies and scores the threat, alerts a web command dashboard and a mobile
app within seconds, and logs everything for after-action review.

> **Scope.** AirWatch only **detects, tracks, alerts and records**. It performs
> no jamming, spoofing, takedown or other countermeasure. Hand-off to a
> countermeasure unit is a human action, recorded in the audit log.

For the demo, all sensor input comes from a **simulator**, so no real sensors
are needed. The architecture is built so simulated sensors can be swapped for
real ones later behind the same detection schema.

---

## Architecture

```
[Sensors / Simulator] -> [Sensor Adapters] -> [Message Bus] -> [Fusion & Tracking]
                                                   |                    |
                                                   v                    v
                                             [Event Store]     [Threat Scoring + Zones]
                                                                        |
                                                            [API + WebSocket Gateway]
                                                               /                 \
                                                   [Command Dashboard]     [Mobile Alert App]
```

Everything runs on **one edge machine with no internet** via Docker Compose.
A national/HQ view is a later phase.

| Part        | Choice                                                      |
|-------------|------------------------------------------------------------|
| Services    | Python 3.12, FastAPI                                        |
| Message bus | NATS (lightweight, works offline)                          |
| Database    | PostgreSQL + PostGIS (tracks, zones, logs)                  |
| Dashboard   | React + TypeScript + MapLibre GL, offline map tiles        |
| Mobile      | React Native (Expo), Android first                         |
| Deployment  | Docker Compose on a single edge box                        |
| Auth        | JWT with roles + TOTP 2FA (Keycloak optional later)        |

---

## Repository layout

```
sentry-airwatch/
├── shared/            airwatch_shared: detection schema + NATS bus helper
├── sim/               simulator service (FastAPI control panel + publisher)
│   └── simulator/scenarios/   the 4 demo scenarios (YAML)
├── deploy/            db init SQL, TLS cert placeholder
├── docker-compose.yml edge stack (bus, db, simulator; more added later)
├── .env.example       copy to .env and fill in secrets
└── .github/workflows/ CI: tests + dependency vulnerability scan
```

---

## Quickstart

### Run the whole stack (Docker)

```bash
cp .env.example .env         # then set POSTGRES_PASSWORD etc.
docker compose up --build
```

- Simulator control panel: http://localhost:8001/
- NATS monitoring:         http://localhost:8222/

Load and start a scenario from the control panel, or:

```bash
curl -X POST localhost:8001/load/single_drone
curl -X POST localhost:8001/start
```

Watch detections flow on the bus (any service subscribing to `detections.>`).

### Develop locally (no Docker)

```bash
make dev     # creates .venv, installs shared + simulator
make test    # runs the suite
```

---

## Detection format (the contract)

Every adapter converts its sensor's output into one `Detection`
(`shared/airwatch_shared/schema/detection.py`) and publishes it to
`detections.<sensor_type>`. Some sensors (RF, acoustic, EO/IR) report **bearing
only** — `position` is null and `bearing_deg` is set; fusion triangulates these
from two or more sensors. Radar and Remote ID report full positions.

Real-standard adapters (SAPIENT, ASTERIX, ASTM F3411) are planned for later;
Phase 0 ships a `SimulatedAdapter` only.

---

## Demo scenarios

| Scenario         | What it shows                                              |
|------------------|-----------------------------------------------------------|
| `single_drone`   | One drone approaches; RF sees it first, radar confirms.   |
| `two_drones`     | Two drones from different directions; two tracks.         |
| `friendly_drone` | Allow-listed Remote ID broadcaster stays green, no alarm. |
| `bird_flock`     | Birds + false-alarm spike held at INFO, no alarm.         |

---

## Build order & progress

Phase 0 build order (from the spec):

- [x] 1. Repo, Docker Compose, NATS, Postgres/PostGIS
- [x] 2. Detection schema + simulator with scenarios
- [ ] 3. Fusion and tracking
- [ ] 4. Threat scoring and zones
- [ ] 5. API + WebSocket
- [ ] 6. Dashboard map and alerts
- [ ] 7. Mobile app
- [ ] 8. Replay, audit log, incident PDF export
- [ ] 9. Remaining scenarios and polish
- [ ] 10. Unit tests (fusion, scoring) + end-to-end alert-timing test

See `docs/SECURITY.md` for the security requirements and their status.

---

## Note on repository location

This project currently lives in a subfolder of `joelmatthews178/cv` because the
build session was locked to that repository and could not create a standalone
one. It is self-contained under `sentry-airwatch/` and is meant to be moved to
its own `sentry-airwatch` repository once that can be created.
