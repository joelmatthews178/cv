"use client";

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
const LiveMap = dynamic(() => import('@/components/LiveMap'), { ssr: false });

type Coord = { lat: number; lng: number };

export default function OnTheGoPage() {
  const [center, setCenter] = useState<Coord | null>(null);
  const [path, setPath] = useState<Coord[]>([]);
  const watchIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        const coord = { lat, lng };
        setCenter(coord);
        setPath((p) => [...p, coord]);
        // send to backend for tracking
        await fetch('/api/location', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ lat, lng, accuracy }),
        });
      },
      console.warn,
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
    );
    return () => {
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">On The Go</h1>
      <p className="text-gray-700">Actively tracking your movement and updating your location for safety.</p>
      <LiveMap center={center} path={path} />
    </div>
  );
}
