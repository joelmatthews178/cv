export default function HomePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Welcome to Urikaa</h1>
      <p className="text-gray-700">
        Your personal safety companion: find friends nearby, trigger emergency alerts, track your
        journey, optimize routes, and verify rides.
      </p>
      <ul className="list-disc pl-6 text-gray-800">
        <li>Find friends and Urikaa users nearby (1 km)</li>
        <li>Trigger emergency to notify loved ones and nearby users</li>
        <li>On The Go active tracking while you travel</li>
        <li>Route optimization with distance and ETA</li>
        <li>Verify rides before entering a vehicle</li>
      </ul>
    </div>
  );
}
