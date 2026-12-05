# Security requirements & status

From the build spec (section 6). Tracked here so nothing is quietly dropped.

| Requirement                                             | Status (Phase 0) | Notes |
|---------------------------------------------------------|------------------|-------|
| TLS everywhere, including inside the Docker network     | Planned          | Cert material goes in `deploy/certs/` (git-ignored). NATS and service-to-service TLS to be enabled before the API/dashboard land; internal traffic is plaintext on the isolated compose network until then. |
| Secrets in environment files, never committed to git    | **Done**         | `.env` is git-ignored; only `.env.example` is tracked. |
| No external calls at runtime (map tiles, fonts, libs)   | Planned          | Simulator makes no outbound calls. Dashboard must ship offline MapLibre tiles (MBTiles) and self-hosted fonts when it lands. |
| Audit log cannot be edited or deleted by any role       | Planned          | Append-only audit table + DB grants arrive with the API (build step 5/8). |
| Dependency vulnerability scan in CI                     | **Done**         | `pip-audit --strict` runs in the `security` job on every push/PR. |

## Threat-handling boundary

AirWatch detects, tracks, alerts and records. It never commands a
countermeasure. "Handed off to [unit]" is an operator action recorded in the
audit log, not an automated effect.
