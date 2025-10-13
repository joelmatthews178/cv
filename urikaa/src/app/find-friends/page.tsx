"use client";

import { useEffect, useState } from 'react';

type User = { id: string; name: string | null; email: string };

export default function FindFriendsPage() {
  const [position, setPosition] = useState<GeolocationPosition | null>(null);
  const [nearby, setNearby] = useState<User[]>([]);
  const [friends, setFriends] = useState<User[]>([]);

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => setPosition(pos),
      () => setPosition(null),
      { enableHighAccuracy: true }
    );
  }, []);

  useEffect(() => {
    async function load() {
      const fRes = await fetch('/api/friends');
      const fJson = await fRes.json();
      setFriends(fJson.friends ?? []);

      if (position) {
        const url = `/api/nearby?lat=${position.coords.latitude}&lng=${position.coords.longitude}&radius=1000`;
        const nRes = await fetch(url);
        const nJson = await nRes.json();
        setNearby(nJson.users ?? []);
      }
    }
    load();
  }, [position]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Find Friends</h1>
      <section>
        <h2 className="font-medium">Your Friends</h2>
        <ul className="list-disc pl-6">
          {friends.map((u) => (
            <li key={u.id}>{u.name ?? u.email}</li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="font-medium">Nearby Urikaa Users (1 km)</h2>
        <ul className="list-disc pl-6">
          {nearby.map((u) => (
            <li key={u.id}>{u.name ?? u.email}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
