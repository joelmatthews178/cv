"use client";

import { useEffect, useState } from 'react';

export default function VerifyRidePage() {
  const [pickup, setPickup] = useState<{ lat: number; lng: number } | null>(null);
  const [dropoff, setDropoff] = useState<{ lat: number; lng: number } | null>(null);
  const [driverName, setDriverName] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [provider, setProvider] = useState('');
  const [verified, setVerified] = useState<boolean | null>(null);

  useEffect(() => {
    navigator.geolocation.getCurrentPosition((pos) => {
      setPickup({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    });
  }, []);

  async function verify() {
    if (!pickup || !dropoff) return;
    const res = await fetch('/api/verify-ride', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        dropoffLat: dropoff.lat,
        dropoffLng: dropoff.lng,
        driverName,
        vehiclePlate,
        provider,
      }),
    });
    const json = await res.json();
    setVerified(json.ride?.verified ?? null);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Verify Ride</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <div>
            <label className="block text-sm">Pickup (lat,lng)</label>
            <input
              className="border px-2 py-1 mr-2"
              placeholder="lat"
              value={pickup?.lat ?? ''}
              onChange={(e) => setPickup((p) => ({ lat: Number(e.target.value), lng: p?.lng ?? 0 }))}
            />
            <input
              className="border px-2 py-1"
              placeholder="lng"
              value={pickup?.lng ?? ''}
              onChange={(e) => setPickup((p) => ({ lat: p?.lat ?? 0, lng: Number(e.target.value) }))}
            />
          </div>
          <div>
            <label className="block text-sm">Dropoff (lat,lng)</label>
            <input
              className="border px-2 py-1 mr-2"
              placeholder="lat"
              value={dropoff?.lat ?? ''}
              onChange={(e) => setDropoff((p) => ({ lat: Number(e.target.value), lng: p?.lng ?? 0 }))}
            />
            <input
              className="border px-2 py-1"
              placeholder="lng"
              value={dropoff?.lng ?? ''}
              onChange={(e) => setDropoff((p) => ({ lat: p?.lat ?? 0, lng: Number(e.target.value) }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input className="border px-2 py-1" placeholder="Driver name" value={driverName} onChange={(e) => setDriverName(e.target.value)} />
            <input className="border px-2 py-1" placeholder="Vehicle plate" value={vehiclePlate} onChange={(e) => setVehiclePlate(e.target.value)} />
            <input className="border px-2 py-1 col-span-2" placeholder="Provider (e.g., Uber)" value={provider} onChange={(e) => setProvider(e.target.value)} />
          </div>
          <button className="px-3 py-2 bg-emerald-600 text-white rounded" onClick={verify} disabled={!pickup || !dropoff}>
            Verify Ride
          </button>
          {verified !== null && (
            <div className={`font-medium ${verified ? 'text-emerald-700' : 'text-red-700'}`}>
              {verified ? 'Ride looks OK' : 'Ride verification failed'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
