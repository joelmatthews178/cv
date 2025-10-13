export default function ProfilePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Profile</h1>
      <p className="text-gray-700">Demo mode: switch user by setting <code>x-demo-user-email</code> header when calling APIs.</p>
      <p className="text-gray-700">Default user is <code>alice@example.com</code>.</p>
    </div>
  );
}
