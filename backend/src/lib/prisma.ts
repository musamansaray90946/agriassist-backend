import { PrismaClient } from '@prisma/client';

// This prevents Next.js/Express hot-reloading from creating too many DB connections
declare global {
  var prisma: PrismaClient | undefined;
}

export const prisma = global.prisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') global.prisma = prisma;