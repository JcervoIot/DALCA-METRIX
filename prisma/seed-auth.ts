import { PrismaClient } from '@prisma/client'
import argon2 from 'argon2'

const prisma = new PrismaClient()

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@dalca.local'
  const adminPassword = process.env.ADMIN_PASSWORD || null

  // Roles
  const roles = ['admin', 'editor', 'viewer', 'auditor']
  for (const name of roles) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, label: name.toUpperCase() },
    })
  }

  // Create or update admin user
  let passwordPlain = adminPassword
  if (!passwordPlain) {
    // generate a temporary password
    passwordPlain = Math.random().toString(36).slice(-10)
    console.log('No ADMIN_PASSWORD provided. Generated temporary admin password:')
    console.log(passwordPlain)
  }

  const passwordHash = await argon2.hash(passwordPlain)

  const user = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { passwordHash },
    create: { email: adminEmail, nombre: 'Administrador', passwordHash },
  })

  const adminRole = await prisma.role.findUnique({ where: { name: 'admin' } })
  if (adminRole) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: adminRole.id } },
      update: {},
      create: { userId: user.id, roleId: adminRole.id },
    })
  }

  console.log(`Admin user ensured: ${adminEmail}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
