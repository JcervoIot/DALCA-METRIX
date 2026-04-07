import express from 'express'
import jwt from 'jsonwebtoken'
import argon2 from 'argon2'
import { randomUUID } from 'crypto'

export function initAuth(prisma: any) {
  const router = express.Router()

  const JWT_SECRET: jwt.Secret = process.env.JWT_SECRET || 'change-me'
  const ACCESS_EXPIRES: jwt.SignOptions['expiresIn'] =
    (process.env.ACCESS_EXPIRES as jwt.SignOptions['expiresIn']) || '15m'

  router.post('/login', async (req, res) => {
    try {
      const { email, password } = req.body || {}
      if (!email || !password) return res.status(400).json({ error: 'missing_credentials' })
      const user = await prisma.user.findUnique({ where: { email } })
      if (!user) return res.status(401).json({ error: 'invalid_credentials' })
      const ok = await argon2.verify(user.passwordHash, password)
      if (!ok) return res.status(401).json({ error: 'invalid_credentials' })

      const accessToken = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES })
      const refreshPlain = randomUUID()
      const refreshHash = await argon2.hash(refreshPlain)
      const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000) // 30d

      await prisma.refreshToken.create({ data: { tokenHash: refreshHash, userId: user.id, expiresAt } })

      return res.json({ accessToken, refreshToken: refreshPlain })
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'server_error' })
    }
  })

  router.post('/refresh', async (req, res) => {
    try {
      const { refreshToken } = req.body || {}
      if (!refreshToken) return res.status(400).json({ error: 'missing_refresh' })

      const candidates = await prisma.refreshToken.findMany({ where: { revoked: false, expiresAt: { gt: new Date() } } })
      for (const cand of candidates) {
        try {
          const ok = await argon2.verify(cand.tokenHash, refreshToken)
          if (ok) {
            const user = await prisma.user.findUnique({ where: { id: cand.userId } })
            if (!user) return res.status(401).json({ error: 'invalid_refresh' })
            const accessToken = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES })
            return res.json({ accessToken })
          }
        } catch (e) {
          // ignore verify errors for this candidate
        }
      }
      return res.status(401).json({ error: 'invalid_refresh' })
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'server_error' })
    }
  })

  router.post('/logout', async (req, res) => {
    try {
      const { refreshToken } = req.body || {}
      if (!refreshToken) return res.status(400).json({ error: 'missing_refresh' })
      const candidates = await prisma.refreshToken.findMany({ where: { revoked: false } })
      for (const cand of candidates) {
        try {
          const ok = await argon2.verify(cand.tokenHash, refreshToken)
          if (ok) {
            await prisma.refreshToken.update({ where: { id: cand.id }, data: { revoked: true } })
            return res.json({ ok: true })
          }
        } catch (e) {}
      }
      return res.status(400).json({ error: 'not_found' })
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'server_error' })
    }
  })

  // Middleware
  function requireAuth(req: any, res: any, next: any) {
    const auth = String(req.headers.authorization || '')
    const parts = auth.split(' ')
    if (parts.length !== 2 || parts[0] !== 'Bearer') return res.status(401).end()
    try {
      const payload: any = jwt.verify(parts[1], JWT_SECRET)
      req.userId = payload.sub
      return next()
    } catch (e) {
      return res.status(401).end()
    }
  }

  function requireRole(...roles: string[]) {
    return async (req: any, res: any, next: any) => {
      const userId = req.userId
      if (!userId) return res.status(401).end()
      const userRoles = await prisma.userRole.findMany({ where: { userId }, include: { role: true } })
      const names = userRoles.map((ur: any) => ur.role.name)
      if (roles.some(r => names.includes(r))) return next()
      return res.status(403).json({ error: 'forbidden' })
    }
  }

  return { router, requireAuth, requireRole }
}

export type InitAuth = typeof initAuth
import express from 'express'
import jwt from 'jsonwebtoken'
import argon2 from 'argon2'
import { randomUUID } from 'crypto'

export function initAuth(prisma: any) {
  const router = express.Router()

  const JWT_SECRET: jwt.Secret = process.env.JWT_SECRET || 'change-me'
  const ACCESS_EXPIRES: jwt.SignOptions['expiresIn'] =
    (process.env.ACCESS_EXPIRES as jwt.SignOptions['expiresIn']) || '15m'

  router.post('/login', async (req, res) => {
    try {
      const { email, password } = req.body || {}
      if (!email || !password) return res.status(400).json({ error: 'missing_credentials' })
      const user = await prisma.user.findUnique({ where: { email } })
      if (!user) return res.status(401).json({ error: 'invalid_credentials' })
      const ok = await argon2.verify(user.passwordHash, password)
      if (!ok) return res.status(401).json({ error: 'invalid_credentials' })

      const accessToken = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES })
      const refreshPlain = randomUUID()
      const refreshHash = await argon2.hash(refreshPlain)
      const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000) // 30d

      await prisma.refreshToken.create({ data: { tokenHash: refreshHash, userId: user.id, expiresAt } })

      return res.json({ accessToken, refreshToken: refreshPlain })
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'server_error' })
    }
  })

  router.post('/refresh', async (req, res) => {
    try {
      const { refreshToken } = req.body || {}
      if (!refreshToken) return res.status(400).json({ error: 'missing_refresh' })

      const candidates = await prisma.refreshToken.findMany({ where: { revoked: false, expiresAt: { gt: new Date() } } })
      for (const cand of candidates) {
        try {
          const ok = await argon2.verify(cand.tokenHash, refreshToken)
          if (ok) {
            const user = await prisma.user.findUnique({ where: { id: cand.userId } })
            if (!user) return res.status(401).json({ error: 'invalid_refresh' })
            const accessToken = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES })
            return res.json({ accessToken })
          }
        } catch (e) {
          // ignore verify errors for this candidate
        }
      }
      return res.status(401).json({ error: 'invalid_refresh' })
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'server_error' })
    }
  })

  router.post('/logout', async (req, res) => {
    try {
      const { refreshToken } = req.body || {}
      if (!refreshToken) return res.status(400).json({ error: 'missing_refresh' })
      const candidates = await prisma.refreshToken.findMany({ where: { revoked: false } })
      for (const cand of candidates) {
        try {
          const ok = await argon2.verify(cand.tokenHash, refreshToken)
          if (ok) {
            await prisma.refreshToken.update({ where: { id: cand.id }, data: { revoked: true } })
            return res.json({ ok: true })
          }
        } catch (e) {}
      }
      return res.status(400).json({ error: 'not_found' })
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'server_error' })
    }
  })

  // Middleware
  function requireAuth(req: any, res: any, next: any) {
    const auth = String(req.headers.authorization || '')
    const parts = auth.split(' ')
    if (parts.length !== 2 || parts[0] !== 'Bearer') return res.status(401).end()
    try {
      const payload: any = jwt.verify(parts[1], JWT_SECRET)
      req.userId = payload.sub
      return next()
    } catch (e) {
      return res.status(401).end()
    }
  }

  function requireRole(...roles: string[]) {
    return async (req: any, res: any, next: any) => {
      const userId = req.userId
      if (!userId) return res.status(401).end()
      const userRoles = await prisma.userRole.findMany({ where: { userId }, include: { role: true } })
      const names = userRoles.map((ur: any) => ur.role.name)
      if (roles.some(r => names.includes(r))) return next()
      return res.status(403).json({ error: 'forbidden' })
    }
  }

  return { router, requireAuth, requireRole }
}

export type InitAuth = typeof initAuth
