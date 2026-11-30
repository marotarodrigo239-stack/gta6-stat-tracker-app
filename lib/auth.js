import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '@/lib/mongo'

// Find an existing user by email or create one with a unique username.
// Shared by the magic-link flow and Google OAuth.
export async function findOrCreateUserByEmail(db, email, preferredName) {
  let user = await db.collection('users').findOne({ email })
  if (user) return user
  const base = (preferredName || email.split('@')[0])
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 16) || `player${Math.floor(Math.random() * 9999)}`
  let unique = base
  let n = 1
  while (await db.collection('users').findOne({ username: unique })) {
    unique = `${base}${n++}`
  }
  user = {
    id: uuidv4(),
    email,
    username: unique,
    displayName: unique,
    isPro: false,
    createdAt: new Date(),
  }
  await db.collection('users').insertOne(user)
  return user
}

const providers = [
  CredentialsProvider({
    id: 'magic-link',
    name: 'Magic Link',
    credentials: {
      token: { label: 'Magic token', type: 'text' },
    },
    async authorize(credentials) {
      if (!credentials?.token) return null
      const db = await getDb()
      const mt = await db.collection('magicTokens').findOne({ token: credentials.token })
      if (!mt) return null
      if (mt.used) return null
      if (new Date(mt.expiresAt) < new Date()) return null

      const user = await findOrCreateUserByEmail(db, mt.email, mt.username)
      await db.collection('magicTokens').updateOne({ token: credentials.token }, { $set: { used: true } })

      return {
        id: user.id,
        email: user.email,
        name: user.displayName,
        username: user.username,
        isPro: !!user.isPro,
      }
    },
  }),
]

// Real Google OAuth — enabled automatically when env vars are set
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(GoogleProvider({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  }))
}

export const authOptions = {
  providers,
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: '/',
  },
  callbacks: {
    async jwt({ token, user, account, trigger }) {
      // First sign-in via Google: map the OAuth profile to our users collection
      if (account?.provider === 'google' && user?.email) {
        const db = await getDb()
        const u = await findOrCreateUserByEmail(db, user.email.toLowerCase(), user.name)
        token.id = u.id
        token.username = u.username
        token.isPro = !!u.isPro
      } else if (user) {
        // First sign-in via magic link (authorize() already shaped the user)
        token.id = user.id
        token.username = user.username
        token.isPro = !!user.isPro
      }
      // Manual refresh via session.update() (e.g., after upgrade)
      if (trigger === 'update' && token.id) {
        const db = await getDb()
        const u = await db.collection('users').findOne({ id: token.id })
        if (u) {
          token.isPro = !!u.isPro
          token.username = u.username
        }
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id
        session.user.username = token.username
        session.user.isPro = !!token.isPro
      }
      return session
    },
  },
  secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
}
