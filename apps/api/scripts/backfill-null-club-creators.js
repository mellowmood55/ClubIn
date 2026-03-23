/* eslint-disable no-console */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || null;

  const nullCreatorRows = await prisma.$queryRaw`
    SELECT id
    FROM clubs
    WHERE "createdById" IS NULL
  `;

  if (!Array.isArray(nullCreatorRows) || nullCreatorRows.length === 0) {
    console.log('No clubs with NULL createdById were found.');
    return;
  }

  let adminUser = null;

  if (adminEmail) {
    adminUser = await prisma.user.findFirst({
      where: { email: adminEmail, role: 'ADMIN' },
      select: { id: true, email: true },
    });

    if (!adminUser) {
      throw new Error(`No ADMIN user found for ADMIN_EMAIL=${adminEmail}`);
    }
  } else {
    adminUser = await prisma.user.findFirst({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true },
    });

    if (!adminUser) {
      throw new Error('No ADMIN user found. Create an admin user first or set ADMIN_EMAIL.');
    }
  }

  const updated = await prisma.$executeRaw`
    UPDATE clubs
    SET "createdById" = ${adminUser.id}
    WHERE "createdById" IS NULL
  `;

  console.log(`Assigned ${updated} club(s) with NULL createdById to ADMIN ${adminUser.email} (${adminUser.id}).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
