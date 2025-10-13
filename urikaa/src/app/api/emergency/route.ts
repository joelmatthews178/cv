import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDemoUserId } from '@/lib/demoUser';
import { haversineDistanceMeters } from '@/lib/geo';

export async function POST(req: NextRequest) {
  const userId = await getDemoUserId(req);
  const body = await req.json().catch(() => ({}));
  const { lat, lng, radiusMeters } = body as { lat?: number; lng?: number; radiusMeters?: number };
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: 'lat,lng required' }, { status: 400 });
  }
  const radius = Number.isFinite(radiusMeters) ? Number(radiusMeters) : 1000;

  const emergency = await prisma.emergency.create({ data: { userId, lat: lat!, lng: lng!, radiusMeters: radius } });

  // Notify: find friends and users within radius (demo: return lists)
  const friends = await prisma.friendship.findMany({
    where: { OR: [{ aId: userId }, { bId: userId }] },
    include: { a: true, b: true },
  });
  const friendUsers = friends.map((f) => (f.aId === userId ? f.b : f.a));

  const latestLocations = await prisma.location.findMany({ orderBy: { createdAt: 'desc' }, take: 1000 });
  const seen = new Set<string>();
  const dedup = latestLocations.filter((l) => {
    if (seen.has(l.userId)) return false;
    seen.add(l.userId);
    return true;
  });
  const nearbyUserIds = dedup
    .filter((l) => haversineDistanceMeters(lat!, lng!, l.lat, l.lng) <= radius)
    .map((l) => l.userId)
    .filter((id) => id !== userId);
  const nearbyUsers = await prisma.user.findMany({ where: { id: { in: nearbyUserIds } } });

  // Create notifications for friends and nearby users
  const notificationsData = [
    ...friendUsers.map((u) => ({ recipientId: u.id, emergencyId: emergency.id, message: 'Friend triggered an emergency nearby.' })),
    ...nearbyUsers.map((u) => ({ recipientId: u.id, emergencyId: emergency.id, message: 'Emergency reported within 1 km.' })),
  ];
  if (notificationsData.length > 0) {
    await prisma.notification.createMany({ data: notificationsData });
  }

  return NextResponse.json({ emergency, notifyFriends: friendUsers, notifyNearby: nearbyUsers });
}
