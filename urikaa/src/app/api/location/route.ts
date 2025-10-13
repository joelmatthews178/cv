import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDemoUserId } from '@/lib/demoUser';

export async function POST(req: NextRequest) {
  const userId = await getDemoUserId(req);
  const body = await req.json().catch(() => ({}));
  const { lat, lng, accuracy } = body as { lat?: number; lng?: number; accuracy?: number };
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    Number.isNaN(lat) ||
    Number.isNaN(lng)
  )
    return NextResponse.json({ error: 'lat,lng required' }, { status: 400 });

  const loc = await prisma.location.create({ data: { userId, lat, lng, accuracy } });
  return NextResponse.json({ location: loc });
}
