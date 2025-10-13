"use client";

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
const LiveMap = dynamic(() => import('@/components/LiveMap'), { ssr: false });

export default function RoutePlannerPage() {
  const [from, setFrom] = useState<{ lat: number; lng: number } | null>(null);
  const [to, setTo] = useState<{ lat: number; lng: number } | null>(null);
  const [geometry, setGeometry] = useState<Array<{ lat: number; lng: number }> | null>(null);
  const [summary, setSummary] = useState<{ distanceMeters: number; etaSec: number } | null>(null);

  useEffect(() => {
    navigator.geolocation.getCurrentPosition((pos) => {
      setFrom({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    });
  }, []);

  async function plan() {
    if (!from || !to) return;
    const url = `/api/routes?fromLat=${from.lat}&fromLng=${from.lng}&toLat=${to.lat}&toLng=${to.lng}`;
    const res = await fetch(url);
    const json = await res.json();
    const coords: Array<[number, number]> = (json.geometry?.coordinates ?? []) as Array<[
      number,
      number
    ]>;
    setGeometry(coords.map(([lng, lat]) => ({ lat, lng })));
    setSummary(json.summary ?? null);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Route Planner</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <div>
            <label className="block text-sm">From (lat,lng)</label>
            <input
              className="border px-2 py-1 mr-2"
              placeholder="lat"
              value={from?.lat ?? ''}
              onChange={(e) => setFrom((p) => ({ lat: Number(e.target.value), lng: p?.lng ?? 0 }))}
            />
            <input
              className="border px-2 py-1"
              placeholder="lng"
              value={from?.lng ?? ''}
              onChange={(e) => setFrom((p) => ({ lat: p?.lat ?? 0, lng: Number(e.target.value) }))}
            />
          </div>
          <div>
            <label className="block text-sm">To (lat,lng)</label>
            <input
              className="border px-2 py-1 mr-2"
              placeholder="lat"
              value={to?.lat ?? ''}
              onChange={(e) => setTo((p) => ({ lat: Number(e.target.value), lng: p?.lng ?? 0 }))}
            />
            <input
              className="border px-2 py-1"
              placeholder="lng"
              value={to?.lng ?? ''}
              onChange={(e) => setTo((p) => ({ lat: p?.lat ?? 0, lng: Number(e.target.value) }))}
            />
          </div>
          <button className="px-3 py-2 bg-blue-600 text-white rounded" onClick={plan} disabled={!from || !to}>
            Plan Route
          </button>
          {summary && (
            <div className="text-sm text-gray-700">
              <div>Distance: {(summary.distanceMeters / 1000).toFixed(2)} km</div>
              <div>ETA: {Math.round(summary.etaSec / 60)} min</div>
            </div>
          )}
        </div>
        <div>
          <LiveMap center={from ?? null} path={geometry ?? undefined} />
        </div>
      </div>
    </div>
  );
}
