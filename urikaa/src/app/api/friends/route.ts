import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDemoUserId } from '@/lib/demoUser';

export async function GET(req: NextRequest) {
  const userId = await getDemoUserId(req);
  // Friendships are undirected; include both directions
  const friends = await prisma.friendship.findMany({
    where: { OR: [{ aId: userId }, { bId: userId }] },
    include: { a: true, b: true },
  });
  const list = friends.map((f) => (f.aId === userId ? f.b : f.a));
  return NextResponse.json({ friends: list });
}
