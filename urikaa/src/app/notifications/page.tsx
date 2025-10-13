"use client";

import { useEffect, useState } from 'react';

type Notification = {
  id: string;
  message: string | null;
  seen: boolean;
  createdAt: string;
  emergency?: { lat: number; lng: number } | null;
};

export default function NotificationsPage() {
  const [list, setList] = useState<Notification[]>([]);

  async function load() {
    const res = await fetch('/api/notifications');
    const json = await res.json();
    setList(json.notifications ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function markAllSeen() {
    await fetch('/api/notifications', { method: 'POST' });
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Notifications</h1>
      <button className="px-3 py-2 bg-gray-800 text-white rounded" onClick={markAllSeen}>
        Mark all as seen
      </button>
      <ul className="space-y-2">
        {list.map((n) => (
          <li key={n.id} className={`p-3 border rounded ${n.seen ? 'opacity-70' : ''}`}>
            <div className="text-sm text-gray-600">{new Date(n.createdAt).toLocaleString()}</div>
            <div className="font-medium">{n.message ?? 'Alert'}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
