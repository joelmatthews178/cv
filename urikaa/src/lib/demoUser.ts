import { NextRequest } from 'next/server';
import { prisma } from './prisma';

export async function getDemoUserId(req: NextRequest): Promise<string> {
  const headerEmail = req.headers.get('x-demo-user-email');
  const searchParamsEmail = req.nextUrl.searchParams.get('userEmail');
  const email = headerEmail || searchParamsEmail || 'alice@example.com';
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    // Fallback: ensure a user exists with this email
    const created = await prisma.user.create({ data: { email, name: email.split('@')[0] } });
    return created.id;
  }
  return user.id;
}
