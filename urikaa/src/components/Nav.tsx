import Link from 'next/link';

export default function Nav() {
  return (
    <nav className="flex gap-3 p-3 border-b sticky top-0 bg-white/80 backdrop-blur z-10">
      <Link href="/" className="font-semibold">Urikaa</Link>
      <Link href="/find-friends">Find Friends</Link>
      <Link href="/emergency">Emergency</Link>
      <Link href="/on-the-go">On The Go</Link>
      <Link href="/route-planner">Route Planner</Link>
      <Link href="/verify-ride">Verify Ride</Link>
      <Link href="/notifications">Notifications</Link>
      <Link href="/profile" className="ml-auto">Profile</Link>
    </nav>
  );
}
