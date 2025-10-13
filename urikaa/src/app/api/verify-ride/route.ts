import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDemoUserId } from '@/lib/demoUser';

export async function POST(req: NextRequest) {
  const userId = await getDemoUserId(req);
  const body = await req.json().catch(() => ({}));
  const { pickupLat, pickupLng, dropoffLat, dropoffLng, driverName, vehiclePlate, provider } =
    body as {
      pickupLat?: number;
      pickupLng?: number;
      dropoffLat?: number;
      dropoffLng?: number;
      driverName?: string;
      vehiclePlate?: string;
      provider?: string;
    };
  if (![pickupLat, pickupLng, dropoffLat, dropoffLng].every(Number.isFinite)) {
    return NextResponse.json({ error: 'pickupLat,pickupLng,dropoffLat,dropoffLng required' }, { status: 400 });
  }

  // Demo verification: ensure fields present and plate length plausible
  const plateOk = !vehiclePlate || vehiclePlate.length >= 5;
  const verified = plateOk;

  const ride = await prisma.ride.create({
    data: {
      userId,
      pickupLat: pickupLat!,
      pickupLng: pickupLng!,
      dropoffLat: dropoffLat!,
      dropoffLng: dropoffLng!,
      driverName,
      vehiclePlate,
      provider,
      verified,
    },
  });

  return NextResponse.json({ ride });
}
