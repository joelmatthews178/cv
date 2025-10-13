# Urikaa Server

Express + Socket.IO demo server for the Urikaa safety app. In-memory storage (replace with a DB for production).

- POST `/api/users` { name, phone }
- POST `/api/users/:userId/friends/request` { toUserId }
- POST `/api/users/:userId/friends/accept` { fromUserId }
- POST `/api/emergency/trigger` { userId, lat, lon, message? }
- GET `/api/route?from=lat,lon&to=lat,lon&profile=driving|foot|bike`
- POST `/api/verify/start` { userId, vehicle: { plate }, driverName? }
- POST `/api/verify/check` { sessionId, code, vehiclePlate? }

WebSocket events:
- `register` { userId }
- `location_update` { userId, lat, lon }
- Receives: `friend_request`, `friend_accepted`, `friend_location`, `emergency_alert`, `ride_verified`
