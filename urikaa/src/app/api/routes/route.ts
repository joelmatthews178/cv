import { NextRequest, NextResponse } from 'next/server';
import { estimateEtaSeconds, haversineDistanceMeters } from '@/lib/geo';

// Simple straight-line route for demo; returns distance/eta
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const fromLat = Number(url.searchParams.get('fromLat'));
  const fromLng = Number(url.searchParams.get('fromLng'));
  const toLat = Number(url.searchParams.get('toLat'));
  const toLng = Number(url.searchParams.get('toLng'));
  if (![fromLat, fromLng, toLat, toLng].every(Number.isFinite)) {
    return NextResponse.json({ error: 'fromLat,fromLng,toLat,toLng required' }, { status: 400 });
  }
  const distanceMeters = haversineDistanceMeters(fromLat, fromLng, toLat, toLng);
  const etaSec = estimateEtaSeconds(distanceMeters);
  return NextResponse.json({
    summary: { distanceMeters, etaSec },
    geometry: {
      type: 'LineString',
      coordinates: [
        [fromLng, fromLat],
        [toLng, toLat],
      ],
    },
  });
}
