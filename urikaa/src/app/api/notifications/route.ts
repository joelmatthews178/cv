import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDemoUserId } from '@/lib/demoUser';

export async function GET(req: NextRequest) {
  const userId = await getDemoUserId(req);
  const notifications = await prisma.notification.findMany({
    where: { recipientId: userId },
    orderBy: { createdAt: 'desc' },
    include: { emergency: true },
  });
  return NextResponse.json({ notifications });
}

export async function POST(req: NextRequest) {
  const userId = await getDemoUserId(req);
  await prisma.notification.updateMany({ where: { recipientId: userId, seen: false }, data: { seen: true } });
  return NextResponse.json({ ok: true });
}
