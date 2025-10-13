import{ NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { haversineDistanceMeters } from '@/lib/geo';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));
  const radius = Number(url.searchParams.get('radius') ?? '1000');
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: 'lat,lng required' }, { status: 400 });
  }

  const latestByUser = await prisma.location.findMany({
    orderBy: { createdAt: 'desc' },
    take: 1000,
  });

  const seen = new Set<string>();
  const dedup = latestByUser.filter((l) => {
    if (seen.has(l.userId)) return false;
    seen.add(l.userId);
    return true;
  });

  const within = dedup.filter((l) => haversineDistanceMeters(lat, lng, l.lat, l.lng) <= radius);
  const users = await prisma.user.findMany({ where: { id: { in: within.map((w) => w.userId) } } });

  return NextResponse.json({ users, count: users.length });
}
