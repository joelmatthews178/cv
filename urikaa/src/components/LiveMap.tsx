"use client";

import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useEffect } from 'react';

L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function FlyTo({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], 15);
  }, [lat, lng, map]);
  return null;
}

export default function LiveMap({
  center,
  path,
}: {
  center: { lat: number; lng: number } | null;
  path?: Array<{ lat: number; lng: number }>;
}) {
  const lat = center?.lat ?? 0;
  const lng = center?.lng ?? 0;
  return (
    <MapContainer center={[lat, lng]} zoom={13} style={{ height: 360, width: '100%' }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
      {center && (
        <>
          <Marker position={[center.lat, center.lng]} />
          <FlyTo lat={center.lat} lng={center.lng} />
        </>
      )}
      {path && path.length >= 2 && (
        <Polyline positions={path.map((p) => [p.lat, p.lng]) as L.LatLngExpression[]} color="blue" />
      )}
    </MapContainer>
  );
}
