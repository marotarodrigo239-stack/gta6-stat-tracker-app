import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'
import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { getDb } from '@/lib/mongo'

// ---------- CORS ----------
function handleCORS(response) {
  response.headers.set('Access-Control-Allow-Origin', process.env.CORS_ORIGINS || '*')
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  response.headers.set('Access-Control-Allow-Credentials', 'true')
  return response
}

export async function OPTIONS() {
  return handleCORS(new NextResponse(null, { status: 200 }))
}

// ---------- Helpers ----------
function randomToken(len = 32) {
  return crypto.randomBytes(len).toString('hex')
}

function cleanDoc(d) {
  if (!d) return d
  const { _id, ...rest } = d
  return rest
}

async function getCurrentUser(db) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null
  const user = await db.collection('users').findOne({ id: session.user.id })
  return user ? cleanDoc(user) : null
}

function computeKD(kills, deaths) {
  if (!deaths || deaths === 0) return Number((kills || 0).toFixed(2))
  return Number(((kills || 0) / deaths).toFixed(2))
}

// Remove duplicate demo users created by past concurrent seeds (keep the
// oldest of each username, drop the extras and their snapshots).
async function dedupeDemoUsers(db) {
  const dupes = await db.collection('users').aggregate([
    { $match: { isDemo: true } },
    { $sort: { createdAt: 1 } },
    { $group: { _id: '$username', ids: { $push: '$id' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]).toArray()
  for (const d of dupes) {
    const extras = d.ids.slice(1)
    await db.collection('users').deleteMany({ id: { $in: extras } })
    await db.collection('snapshots').deleteMany({ userId: { $in: extras } })
  }
  return dupes.length
}

// Once per server instance: unique indexes so duplicate usernames/emails
// can never be inserted again, even under concurrent requests.
let indexesEnsured = false
async function ensureIndexes(db) {
  if (indexesEnsured) return
  try {
    await db.collection('users').createIndex({ username: 1 }, { unique: true })
    await db.collection('users').createIndex({ email: 1 }, { unique: true })
    indexesEnsured = true
  } catch (e) {
    console.log('ensureIndexes skipped:', e.message)
  }
}

let demoChecked = false
async function ensureDemoUsers(db) {
  try {
    if (demoChecked) return
    await dedupeDemoUsers(db)
    await ensureIndexes(db)
    const existing = await db.collection('users').countDocuments({ isDemo: true })
    if (existing > 0) { demoChecked = true; return }
    // Atomic claim: only the request that inserts the marker gets to seed,
    // concurrent requests bail out instead of double-seeding.
    const claim = await db.collection('meta').updateOne(
      { _id: 'demoSeed' },
      { $setOnInsert: { seededAt: new Date() } },
      { upsert: true }
    )
    if (!claim.upsertedCount) { demoChecked = true; return }
    const demos = [
      { username: 'VinnyLeone', displayName: 'Vinny Leone', email: 'vinny@demo.gta', isPro: true },
      { username: 'LuciaReyes', displayName: 'Lucia Reyes', email: 'lucia@demo.gta', isPro: true },
      { username: 'JasonDuval', displayName: 'Jason Duval', email: 'jason@demo.gta', isPro: false },
      { username: 'CayoKing',   displayName: 'Cayo King',   email: 'cayo@demo.gta',  isPro: false },
      { username: 'NightRider', displayName: 'Night Rider', email: 'night@demo.gta', isPro: true },
    ]
    for (const d of demos) {
      const uid = uuidv4()
      await db.collection('users').insertOne({
        id: uid, email: d.email, username: d.username, displayName: d.displayName,
        isPro: d.isPro, isDemo: true, createdAt: new Date(),
      })
      const baseMoney = 500_000 + Math.floor(Math.random() * 2_000_000)
      const baseRp = 20 + Math.floor(Math.random() * 80)
      const baseKills = 500 + Math.floor(Math.random() * 2000)
      const baseDeaths = 300 + Math.floor(Math.random() * 1500)
      for (let i = 13; i >= 0; i--) {
        const when = new Date(); when.setDate(when.getDate() - i)
        const money = baseMoney + (13 - i) * (50_000 + Math.floor(Math.random() * 120_000))
        const rp = baseRp + (13 - i) * 0.8 + Math.random() * 0.5
        const pk = baseKills + (13 - i) * (15 + Math.floor(Math.random() * 10))
        const pd = baseDeaths + (13 - i) * (8 + Math.floor(Math.random() * 6))
        const missionsCompleted = 40 + (13 - i) * (3 + Math.floor(Math.random() * 3))
        const missionsSuccess = Math.floor(missionsCompleted * (0.82 + Math.random() * 0.15))
        const heistsCompleted = 6 + (13 - i)
        const heistsSuccess = Math.floor(heistsCompleted * (0.7 + Math.random() * 0.25))
        const epm = 85_000 + Math.floor(Math.random() * 120_000)
        await db.collection('snapshots').insertOne({
          id: uuidv4(), userId: uid, username: d.username, capturedAt: when,
          money, epm, rp: Number(rp.toFixed(1)),
          playerKills: pk, playerDeaths: pd, kd: computeKD(pk, pd),
          missionsCompleted, missionsSuccess, heistsCompleted, heistsSuccess, isDemo: true,
        })
      }
    }
    demoChecked = true
  } catch (e) {
    // Silent - most likely a concurrent seed race condition
    console.log('ensureDemoUsers skipped:', e.message)
  }
}

// ---------- Router ----------
async function handleRoute(request, { params }) {
  const { path = [] } = params
  const route = `/${path.join('/')}`
  const method = request.method

  try {
    if ((route === '/' || route === '/root') && method === 'GET') {
      return handleCORS(NextResponse.json({ message: 'GTA6StatTracker API up', version: '2.0.0' }))
    }

    // ---- Public config: which integrations run in real vs mock mode (no DB needed) ----
    if (route === '/config' && method === 'GET') {
      return handleCORS(NextResponse.json({
        stripeLive: !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID),
        emailLive: !!process.env.RESEND_API_KEY,
        googleEnabled: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      }))
    }

    const db = await getDb()

    // ---- Seed demo ----
    if (route === '/seed-demo' && method === 'POST') {
      await ensureDemoUsers(db)
      const count = await db.collection('users').countDocuments({ isDemo: true })
      return handleCORS(NextResponse.json({ ok: true, demoUsers: count }))
    }

    // ---- Magic link generation ----
    // Real mode when RESEND_API_KEY is set (email sent, token never exposed).
    // MOCK mode otherwise (link returned directly, shown in the UI).
    // The actual session creation is done by NextAuth via signIn('magic-link', { token }).
    if (route === '/magic-link' && method === 'POST') {
      const body = await request.json().catch(() => ({}))
      const email = (body.email || '').trim().toLowerCase()
      const username = (body.username || '').trim()
      if (!email || !/.+@.+\..+/.test(email)) {
        return handleCORS(NextResponse.json({ error: 'Valid email required' }, { status: 400 }))
      }
      const token = randomToken(24)
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000)
      await db.collection('magicTokens').insertOne({
        token, email, username: username || null, expiresAt, used: false, createdAt: new Date(),
      })
      const base = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_BASE_URL || ''
      const magicLink = `${base}/?magicToken=${token}`

      if (process.env.RESEND_API_KEY) {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM || 'GTA6StatTracker <onboarding@resend.dev>',
            to: [email],
            subject: 'Your GTA6StatTracker sign-in link',
            html: `
              <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
                <h2>Sign in to GTA6StatTracker</h2>
                <p>Click the button below to sign in. This link expires in 15 minutes and can be used once.</p>
                <p style="margin:28px 0">
                  <a href="${magicLink}" style="background:#db2777;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold">Sign in</a>
                </p>
                <p style="color:#888;font-size:12px">If you didn't request this, you can safely ignore this email.</p>
              </div>`,
          }),
        })
        if (!resp.ok) {
          const detail = await resp.text().catch(() => '')
          console.error('Resend error:', resp.status, detail)
          return handleCORS(NextResponse.json({ error: 'Failed to send email - check RESEND_API_KEY / EMAIL_FROM' }, { status: 502 }))
        }
        return handleCORS(NextResponse.json({
          ok: true, mock: false,
          message: 'Magic link sent - check your inbox',
          expiresIn: '15 minutes',
        }))
      }

      return handleCORS(NextResponse.json({
        ok: true, mock: true,
        message: 'Magic link generated (MOCK mode - no email sent)',
        magicLink,
        token,
        expiresIn: '15 minutes',
      }))
    }

    // ---- Public: user lookup by username ----
    if (route.startsWith('/users/') && method === 'GET') {
      const username = decodeURIComponent(route.replace('/users/', ''))
      await ensureDemoUsers(db)
      const user = await db.collection('users').findOne({ username })
      if (!user) return handleCORS(NextResponse.json({ error: 'Player not found' }, { status: 404 }))
      const latest = await db.collection('snapshots').find({ userId: user.id })
        .sort({ capturedAt: -1 }).limit(1).toArray()
      const totalSnapshots = await db.collection('snapshots').countDocuments({ userId: user.id })
      return handleCORS(NextResponse.json({
        user: {
          id: user.id, username: user.username, displayName: user.displayName,
          isPro: !!user.isPro, createdAt: user.createdAt,
        },
        latest: latest[0] ? cleanDoc(latest[0]) : null,
        totalSnapshots,
      }))
    }

    // ---- Search ----
    if (route === '/search' && method === 'GET') {
      const url = new URL(request.url)
      const q = (url.searchParams.get('q') || '').trim()
      if (!q) return handleCORS(NextResponse.json({ results: [] }))
      await ensureDemoUsers(db)
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      const users = await db.collection('users').find({ username: regex }).limit(8).toArray()
      return handleCORS(NextResponse.json({
        results: users.map(u => ({ username: u.username, displayName: u.displayName, isPro: !!u.isPro }))
      }))
    }

    // ---- Stats: snapshot (auth) ----
    if (route === '/stats/snapshot' && method === 'POST') {
      const user = await getCurrentUser(db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const body = await request.json().catch(() => ({}))
      const snap = {
        id: uuidv4(), userId: user.id, username: user.username,
        capturedAt: body.capturedAt ? new Date(body.capturedAt) : new Date(),
        money: Number(body.money) || 0,
        epm: Number(body.epm) || 0,
        rp: Number(body.rp) || 0,
        playerKills: Number(body.playerKills) || 0,
        playerDeaths: Number(body.playerDeaths) || 0,
        kd: computeKD(Number(body.playerKills) || 0, Number(body.playerDeaths) || 0),
        missionsCompleted: Number(body.missionsCompleted) || 0,
        missionsSuccess: Number(body.missionsSuccess) || 0,
        heistsCompleted: Number(body.heistsCompleted) || 0,
        heistsSuccess: Number(body.heistsSuccess) || 0,
        createdAt: new Date(),
      }
      await db.collection('snapshots').insertOne(snap)
      return handleCORS(NextResponse.json({ ok: true, snapshot: cleanDoc(snap) }))
    }

    // ---- Stats history (auth) ----
    if (route === '/stats/history' && method === 'GET') {
      const user = await getCurrentUser(db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const snaps = await db.collection('snapshots').find({ userId: user.id })
        .sort({ capturedAt: 1 }).limit(500).toArray()
      return handleCORS(NextResponse.json({ snapshots: snaps.map(cleanDoc) }))
    }

    // ---- Stats me (auth) ----
    if (route === '/stats/me' && method === 'GET') {
      const user = await getCurrentUser(db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const latest = await db.collection('snapshots').find({ userId: user.id })
        .sort({ capturedAt: -1 }).limit(1).toArray()
      const total = await db.collection('snapshots').countDocuments({ userId: user.id })
      return handleCORS(NextResponse.json({
        user, latest: latest[0] ? cleanDoc(latest[0]) : null, totalSnapshots: total,
      }))
    }

    // ---- Stats delete (auth) ----
    if (route.startsWith('/stats/snapshot/') && method === 'DELETE') {
      const user = await getCurrentUser(db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.replace('/stats/snapshot/', '')
      await db.collection('snapshots').deleteOne({ id, userId: user.id })
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // ---- Leaderboard (public) ----
    if (route === '/leaderboard' && method === 'GET') {
      await ensureDemoUsers(db)
      const url = new URL(request.url)
      const metric = url.searchParams.get('metric') || 'money'
      const validMetrics = { money: 'money', kd: 'kd', rp: 'rp', epm: 'epm' }
      const field = validMetrics[metric] || 'money'
      const pipeline = [
        { $sort: { capturedAt: -1 } },
        { $group: { _id: '$userId', username: { $first: '$username' }, latest: { $first: '$$ROOT' } } },
        { $sort: { [`latest.${field}`]: -1 } },
        { $limit: 20 },
      ]
      const agg = await db.collection('snapshots').aggregate(pipeline).toArray()
      const userIds = agg.map(a => a._id)
      const users = await db.collection('users').find({ id: { $in: userIds } }).toArray()
      const userMap = new Map(users.map(u => [u.id, u]))
      const rows = agg.map((a, idx) => {
        const u = userMap.get(a._id) || {}
        return {
          rank: idx + 1, username: a.username,
          displayName: u.displayName || a.username, isPro: !!u.isPro,
          value: a.latest[field], metric: field, capturedAt: a.latest.capturedAt,
        }
      })
      return handleCORS(NextResponse.json({ metric: field, leaderboard: rows }))
    }

    // ---- Billing: create checkout ----
    // Real Stripe Checkout when STRIPE_SECRET_KEY + STRIPE_PRICE_ID are set, MOCK otherwise.
    if (route === '/billing/checkout' && method === 'POST') {
      const user = await getCurrentUser(db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const base = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_BASE_URL || ''

      if (process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID) {
        const params = new URLSearchParams({
          mode: 'subscription',
          'line_items[0][price]': process.env.STRIPE_PRICE_ID,
          'line_items[0][quantity]': '1',
          success_url: `${base}/dashboard?tab=upgrade&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${base}/dashboard?tab=upgrade`,
          client_reference_id: user.id,
          customer_email: user.email,
        })
        const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params,
        })
        const cs = await resp.json().catch(() => ({}))
        if (!resp.ok) {
          console.error('Stripe checkout error:', cs.error?.message)
          return handleCORS(NextResponse.json({ error: cs.error?.message || 'Stripe checkout failed' }, { status: 502 }))
        }
        await db.collection('checkoutSessions').insertOne({
          id: cs.id, userId: user.id, plan: 'pro_monthly', status: 'pending', live: true, createdAt: new Date(),
        })
        return handleCORS(NextResponse.json({ ok: true, sessionId: cs.id, url: cs.url, mock: false }))
      }

      const sessionId = 'cs_mock_' + randomToken(12)
      await db.collection('checkoutSessions').insertOne({
        id: sessionId, userId: user.id, plan: 'pro_monthly',
        amount: 999, currency: 'usd', status: 'pending', createdAt: new Date(),
      })
      return handleCORS(NextResponse.json({
        ok: true, sessionId, url: `${base}/billing/mock-checkout?session_id=${sessionId}`, mock: true,
      }))
    }

    // ---- Billing: confirm ----
    // Real mode verifies payment status with Stripe; MOCK mode trusts the simulated session.
    if (route === '/billing/confirm' && method === 'POST') {
      const user = await getCurrentUser(db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const body = await request.json().catch(() => ({}))
      const sessionId = body.sessionId
      if (!sessionId) return handleCORS(NextResponse.json({ error: 'sessionId required' }, { status: 400 }))

      if (process.env.STRIPE_SECRET_KEY && !sessionId.startsWith('cs_mock_')) {
        const resp = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
          headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
        })
        const cs = await resp.json().catch(() => ({}))
        if (!resp.ok) {
          return handleCORS(NextResponse.json({ error: cs.error?.message || 'Stripe session lookup failed' }, { status: 502 }))
        }
        if (cs.client_reference_id !== user.id) {
          return handleCORS(NextResponse.json({ error: 'Session does not belong to you' }, { status: 403 }))
        }
        if (cs.payment_status !== 'paid') {
          return handleCORS(NextResponse.json({ error: 'Payment not completed' }, { status: 402 }))
        }
        await db.collection('checkoutSessions').updateOne(
          { id: sessionId },
          { $set: { status: 'paid', paidAt: new Date() } },
          { upsert: true }
        )
        await db.collection('users').updateOne({ id: user.id }, {
          $set: {
            isPro: true, proSince: new Date(),
            stripeCustomerId: cs.customer || null,
            stripeSubscriptionId: cs.subscription || null,
          },
        })
        return handleCORS(NextResponse.json({ ok: true, isPro: true }))
      }

      const cs = await db.collection('checkoutSessions').findOne({ id: sessionId, userId: user.id })
      if (!cs) return handleCORS(NextResponse.json({ error: 'Session not found' }, { status: 404 }))
      await db.collection('checkoutSessions').updateOne({ id: sessionId }, { $set: { status: 'paid', paidAt: new Date() } })
      await db.collection('users').updateOne({ id: user.id }, { $set: { isPro: true, proSince: new Date() } })
      return handleCORS(NextResponse.json({ ok: true, isPro: true }))
    }

    // ---- Billing MOCK: downgrade (for testing) ----
    if (route === '/billing/downgrade' && method === 'POST') {
      const user = await getCurrentUser(db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      await db.collection('users').updateOne({ id: user.id }, { $set: { isPro: false } })
      return handleCORS(NextResponse.json({ ok: true, isPro: false }))
    }

    // ---- Stripe webhook ----
    // Set STRIPE_WEBHOOK_SECRET and point Stripe at /api/billing/webhook.
    // Keeps isPro in sync on payment and subscription cancellation.
    if (route === '/billing/webhook' && method === 'POST') {
      const whSecret = process.env.STRIPE_WEBHOOK_SECRET
      if (!whSecret) return handleCORS(NextResponse.json({ received: true, mock: true }))

      const payload = await request.text()
      const sigHeader = request.headers.get('stripe-signature') || ''
      const sig = {}
      for (const part of sigHeader.split(',')) {
        const [k, v] = part.split('=')
        if (k && v) sig[k.trim()] = v.trim()
      }
      if (!sig.t || !sig.v1 || Math.abs(Date.now() / 1000 - Number(sig.t)) > 300) {
        return handleCORS(NextResponse.json({ error: 'Invalid signature header' }, { status: 400 }))
      }
      const expected = crypto.createHmac('sha256', whSecret).update(`${sig.t}.${payload}`).digest('hex')
      const a = Buffer.from(expected, 'hex')
      const b = Buffer.from(sig.v1, 'hex')
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return handleCORS(NextResponse.json({ error: 'Signature verification failed' }, { status: 400 }))
      }

      const event = JSON.parse(payload)
      if (event.type === 'checkout.session.completed') {
        const cs = event.data.object
        if (cs.client_reference_id && cs.payment_status === 'paid') {
          await db.collection('users').updateOne({ id: cs.client_reference_id }, {
            $set: {
              isPro: true, proSince: new Date(),
              stripeCustomerId: cs.customer || null,
              stripeSubscriptionId: cs.subscription || null,
            },
          })
          await db.collection('checkoutSessions').updateOne(
            { id: cs.id },
            { $set: { status: 'paid', paidAt: new Date() } },
            { upsert: true }
          )
        }
      }
      if (event.type === 'customer.subscription.deleted') {
        const sub = event.data.object
        await db.collection('users').updateOne(
          { stripeSubscriptionId: sub.id },
          { $set: { isPro: false } }
        )
      }
      return handleCORS(NextResponse.json({ received: true }))
    }

    return handleCORS(NextResponse.json({ error: `Route ${route} not found` }, { status: 404 }))
  } catch (error) {
    console.error('API Error:', error)
    return handleCORS(NextResponse.json({ error: 'Internal server error', detail: String(error.message || error) }, { status: 500 }))
  }
}

export const GET = handleRoute
export const POST = handleRoute
export const PUT = handleRoute
export const DELETE = handleRoute
export const PATCH = handleRoute
