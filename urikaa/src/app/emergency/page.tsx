"use client";

import { useEffect, useState } from 'react';

type User = { id: string; name: string | null; email: string };
export default function EmergencyPage() {
  const [position, setPosition] = useState<GeolocationPosition | null>(null);
  const [result, setResult] = useState<{
    notifyFriends: User[];
    notifyNearby: User[];
  } | null>(null);

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => setPosition(pos),
      () => setPosition(null),
      { enableHighAccuracy: true }
    );
  }, []);

  async function triggerEmergency() {
    if (!position) return;
    const res = await fetch('/api/emergency', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        radiusMeters: 1000,
      }),
    });
    const json = await res.json();
    setResult({ notifyFriends: json.notifyFriends ?? [], notifyNearby: json.notifyNearby ?? [] });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Emergency</h1>
      <button
        className="px-6 py-3 rounded-full bg-red-600 text-white text-lg font-bold"
        onClick={triggerEmergency}
        disabled={!position}
      >
        Trigger Emergency
      </button>

      {result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h2 className="font-medium">Will notify your friends</h2>
            <ul className="list-disc pl-6">
              {result.notifyFriends.map((u) => (
                <li key={u.id}>{u.name ?? u.email}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-medium">Nearby Urikaa users within 1 km</h2>
            <ul className="list-disc pl-6">
              {result.notifyNearby.map((u) => (
                <li key={u.id}>{u.name ?? u.email}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
