import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import axios from 'axios';
import { z } from 'zod';
import { haversineDistanceMeters, LatLng } from './utils/distance.js';

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

// In-memory data stores (for demo; replace with DB in production)

type User = {
  userId: string;
  name: string;
  phone: string;
  friends: Set<string>;
  socketId?: string;
  lastLocation?: { lat: number; lon: number; timestamp: number };
};

const users = new Map<string, User>();
const phoneToUserId = new Map<string, string>();
const friendRequests = new Map<string, Set<string>>(); // key: toUserId, value: set of fromUserIds

// Ride verification sessions

type RideSession = {
  sessionId: string;
  userId: string;
  vehiclePlate: string;
  driverName?: string;
  code: string; // 6-digit code
  status: 'pending' | 'verified' | 'expired';
  createdAt: number;
  expiresAt: number;
};

const rideSessions = new Map<string, RideSession>();

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function now(): number { return Date.now(); }

function cleanupExpiredSessions() {
  const t = now();
  for (const [id, s] of rideSessions) {
    if (s.expiresAt <= t && s.status === 'pending') {
      s.status = 'expired';
      rideSessions.set(id, s);
    }
  }
}
setInterval(cleanupExpiredSessions, 60_000);

// Socket.IO handlers
io.on('connection', (socket) => {
  socket.on('register', (data: { userId: string }) => {
    const { userId } = data;
    const existing = users.get(userId);
    if (existing) {
      existing.socketId = socket.id;
      users.set(userId, existing);
    }
  });

  socket.on('location_update', (data: { userId: string; lat: number; lon: number }) => {
    const u = users.get(data.userId);
    if (!u) return;
    u.lastLocation = { lat: data.lat, lon: data.lon, timestamp: now() };
    users.set(u.userId, u);
    // Notify friends of this user's location update
    for (const friendId of u.friends) {
      const f = users.get(friendId);
      if (f?.socketId) {
        io.to(f.socketId).emit('friend_location', {
          userId: u.userId,
          lat: data.lat,
          lon: data.lon,
          timestamp: u.lastLocation.timestamp,
        });
      }
    }
  });

  socket.on('disconnect', () => {
    for (const u of users.values()) {
      if (u.socketId === socket.id) {
        u.socketId = undefined;
        users.set(u.userId, u);
        break;
      }
    }
  });
});

// Health check
app.get('/healthz', (_req, res) => {
  res.json({ ok: true });
});

// Users
const createUserSchema = z.object({ name: z.string().min(1), phone: z.string().min(3) });
app.post('/api/users', (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { name, phone } = parsed.data;
  if (phoneToUserId.has(phone)) return res.status(409).json({ error: 'phone_taken' });
  const userId = uuidv4();
  const user: User = { userId, name, phone, friends: new Set() };
  users.set(userId, user);
  phoneToUserId.set(phone, userId);
  res.status(201).json({ userId, name, phone });
});

app.get('/api/users/:userId', (req, res) => {
  const user = users.get(req.params.userId);
  if (!user) return res.status(404).json({ error: 'not_found' });
  res.json({ userId: user.userId, name: user.name, phone: user.phone });
});

app.get('/api/users/search', (req, res) => {
  const q = String(req.query.q || '').toLowerCase();
  if (!q) return res.json([]);
  const out = [] as Array<{ userId: string; name: string; phone: string }>;
  for (const u of users.values()) {
    if (u.name.toLowerCase().includes(q) || u.phone.includes(q)) out.push({ userId: u.userId, name: u.name, phone: u.phone });
  }
  res.json(out);
});

app.get('/api/users/:userId/friends', (req, res) => {
  const u = users.get(req.params.userId);
  if (!u) return res.status(404).json({ error: 'not_found' });
  const friends = Array.from(u.friends).map((fid) => {
    const f = users.get(fid);
    return f ? { userId: f.userId, name: f.name, phone: f.phone } : undefined;
  }).filter(Boolean);
  res.json(friends);
});

const friendRequestSchema = z.object({ toUserId: z.string().uuid() });
app.post('/api/users/:userId/friends/request', (req, res) => {
  const fromUserId = req.params.userId;
  const fromUser = users.get(fromUserId);
  if (!fromUser) return res.status(404).json({ error: 'from_not_found' });
  const parsed = friendRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { toUserId } = parsed.data;
  const toUser = users.get(toUserId);
  if (!toUser) return res.status(404).json({ error: 'to_not_found' });
  if (toUser.friends.has(fromUserId)) return res.status(409).json({ error: 'already_friends' });
  const set = friendRequests.get(toUserId) ?? new Set<string>();
  set.add(fromUserId);
  friendRequests.set(toUserId, set);
  if (toUser.socketId) io.to(toUser.socketId).emit('friend_request', { fromUserId, name: fromUser.name });
  res.json({ ok: true });
});

const friendAcceptSchema = z.object({ fromUserId: z.string().uuid() });
app.post('/api/users/:userId/friends/accept', (req, res) => {
  const toUserId = req.params.userId;
  const toUser = users.get(toUserId);
  if (!toUser) return res.status(404).json({ error: 'to_not_found' });
  const parsed = friendAcceptSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { fromUserId } = parsed.data;
  const fromUser = users.get(fromUserId);
  if (!fromUser) return res.status(404).json({ error: 'from_not_found' });
  const pending = friendRequests.get(toUserId);
  if (!pending || !pending.has(fromUserId)) return res.status(409).json({ error: 'no_request' });
  pending.delete(fromUserId);
  toUser.friends.add(fromUserId);
  fromUser.friends.add(toUserId);
  users.set(toUserId, toUser);
  users.set(fromUserId, fromUser);
  if (fromUser.socketId) io.to(fromUser.socketId).emit('friend_accepted', { byUserId: toUserId, name: toUser.name });
  res.json({ ok: true });
});

// Emergency
const emergencySchema = z.object({ userId: z.string().uuid(), lat: z.number(), lon: z.number(), message: z.string().optional() });
app.post('/api/emergency/trigger', (req, res) => {
  const parsed = emergencySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { userId, lat, lon, message } = parsed.data;
  const u = users.get(userId);
  if (!u) return res.status(404).json({ error: 'user_not_found' });
  const origin: LatLng = { lat, lon };

  // Build recipient set: friends + nearby users within 1 km
  const recipientIds = new Set<string>();
  for (const fid of u.friends) recipientIds.add(fid);
  for (const candidate of users.values()) {
    if (candidate.userId === userId) continue;
    if (!candidate.lastLocation) continue;
    const dist = haversineDistanceMeters(origin, candidate.lastLocation);
    if (dist <= 1000) recipientIds.add(candidate.userId);
  }

  const payload = {
    type: 'emergency_alert' as const,
    fromUserId: userId,
    lat,
    lon,
    message: message ?? 'Emergency!',
    timestamp: now(),
  };

  let delivered = 0;
  for (const rid of recipientIds) {
    const r = users.get(rid);
    if (r?.socketId) {
      io.to(r.socketId).emit('emergency_alert', payload);
      delivered += 1;
    }
  }

  res.json({ ok: true, recipients: recipientIds.size, delivered });
});

// Route optimization (OSRM proxy)
app.get('/api/route', async (req, res) => {
  try {
    const from = String(req.query.from || '');
    const to = String(req.query.to || '');
    const profile = String(req.query.profile || 'driving');
    const [fromLat, fromLon] = from.split(',').map(Number);
    const [toLat, toLon] = to.split(',').map(Number);
    if (!Number.isFinite(fromLat) || !Number.isFinite(fromLon) || !Number.isFinite(toLat) || !Number.isFinite(toLon)) {
      return res.status(400).json({ error: 'invalid_coords' });
    }
    const url = `https://router.project-osrm.org/route/v1/${encodeURIComponent(profile)}/${fromLon},${fromLat};${toLon},${toLat}?overview=false&alternatives=false&steps=true`;
    const r = await axios.get(url, { timeout: 10_000 });
    res.json(r.data);
  } catch (err) {
    res.status(502).json({ error: 'route_service_unavailable' });
  }
});

// Ride verification
const verifyStartSchema = z.object({ userId: z.string().uuid(), vehicle: z.object({ plate: z.string().min(3) }), driverName: z.string().optional() });
app.post('/api/verify/start', (req, res) => {
  const parsed = verifyStartSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { userId, vehicle, driverName } = parsed.data;
  const sessionId = uuidv4();
  const code = generateCode();
  const createdAt = now();
  const expiresAt = createdAt + 15 * 60_000; // 15 minutes
  const session: RideSession = { sessionId, userId, vehiclePlate: vehicle.plate, driverName, code, status: 'pending', createdAt, expiresAt };
  rideSessions.set(sessionId, session);
  res.status(201).json({ sessionId, code, expiresAt });
});

const verifyCheckSchema = z.object({ sessionId: z.string().uuid(), code: z.string().length(6), vehiclePlate: z.string().optional() });
app.post('/api/verify/check', (req, res) => {
  const parsed = verifyCheckSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const { sessionId, code, vehiclePlate } = parsed.data;
  const session = rideSessions.get(sessionId);
  if (!session) return res.status(404).json({ error: 'not_found' });
  if (session.status !== 'pending') return res.status(409).json({ error: 'not_pending', status: session.status });
  if (session.expiresAt <= now()) { session.status = 'expired'; rideSessions.set(sessionId, session); return res.status(409).json({ error: 'expired' }); }
  if (session.code !== code) return res.status(401).json({ error: 'invalid_code' });
  if (vehiclePlate && session.vehiclePlate !== vehiclePlate) return res.status(401).json({ error: 'vehicle_mismatch' });
  session.status = 'verified';
  rideSessions.set(sessionId, session);
  const owner = users.get(session.userId);
  if (owner?.socketId) io.to(owner.socketId).emit('ride_verified', { sessionId, timestamp: now() });
  res.json({ ok: true });
});

app.get('/api/verify/:sessionId', (req, res) => {
  const session = rideSessions.get(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'not_found' });
  const nowMs = now();
  const remainingMs = Math.max(0, session.expiresAt - nowMs);
  res.json({ sessionId: session.sessionId, status: session.status, expiresInMs: remainingMs });
});

const PORT = Number(process.env.PORT || 4000);
httpServer.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Urikaa server listening on :${PORT}`);
});
