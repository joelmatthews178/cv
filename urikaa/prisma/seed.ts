import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Create users
  const alice = await prisma.user.upsert({
    where: { email: 'alice@example.com' },
    update: {},
    create: { name: 'Alice', email: 'alice@example.com', phone: '+10000000001' },
  });
  const bob = await prisma.user.upsert({
    where: { email: 'bob@example.com' },
    update: {},
    create: { name: 'Bob', email: 'bob@example.com', phone: '+10000000002' },
  });
  const carol = await prisma.user.upsert({
    where: { email: 'carol@example.com' },
    update: {},
    create: { name: 'Carol', email: 'carol@example.com', phone: '+10000000003' },
  });

  // Friendships (undirected represented by ordered pair)
  await prisma.friendship.upsert({
    where: { aId_bId: { aId: alice.id, bId: bob.id } },
    update: {},
    create: { aId: alice.id, bId: bob.id },
  });
  await prisma.friendship.upsert({
    where: { aId_bId: { aId: bob.id, bId: carol.id } },
    update: {},
    create: { aId: bob.id, bId: carol.id },
  });

  // Seed some recent locations around a center (for demo)
  const center = { lat: -1.286389, lng: 36.817223 }; // Nairobi CBD
  const jitter = () => (Math.random() - 0.5) * 0.01; // ~1km jitter

  const users = [alice, bob, carol];
  for (const user of users) {
    await prisma.location.create({
      data: {
        userId: user.id,
        lat: center.lat + jitter(),
        lng: center.lng + jitter(),
        accuracy: 10,
      },
    });
  }

  console.log('Seeded users, friendships, and locations.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
