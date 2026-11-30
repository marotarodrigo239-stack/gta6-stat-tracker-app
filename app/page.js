'use client'

import { useEffect, useRef, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { signIn, signOut, useSession, getProviders } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import { Search, Sparkles, Trophy, TrendingUp, Crosshair, DollarSign, Shield, ChevronRight, Zap, Loader2, Copy, ExternalLink, LogIn, UserPlus, LineChart, Crown, ScanLine, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { Reveal, ScrollProgress, Parallax } from '@/components/animate'

const LAUNCH_TS = Date.UTC(2026, 10, 19) // GTA 6 — Nov 19, 2026

const FEATURES = [
  { icon: Crosshair, title: 'KD Ratio', desc: 'Real-time K/D tracking with trend analysis' },
  { icon: DollarSign, title: 'Earnings', desc: 'Track money earned + EPM (earnings per hour)' },
  { icon: Shield, title: 'Heists & Missions', desc: 'Success rate, completion stats per type' },
  { icon: TrendingUp, title: 'Historical Snapshots', desc: 'Daily/weekly progression — Pro exclusive' },
  { icon: Trophy, title: 'Global Leaderboards', desc: 'Compete by money, KD, RP, EPM' },
  { icon: Zap, title: 'Public Profiles', desc: 'Share your stats via /player/yourname' },
]

const STEPS = [
  { icon: UserPlus, title: '1 · Claim your username', desc: 'Sign up free in 10 seconds and reserve your player handle before launch. It becomes your public profile URL.' },
  { icon: ScanLine, title: '2 · Log your stats', desc: 'Type them in or scan a screenshot — our in-browser OCR pre-fills the form. Takes under a minute.' },
  { icon: Trophy, title: '3 · Climb & share', desc: 'Rank on global leaderboards, share your profile link, and (Pro) watch your progression graphs grow.' },
]

const FAQ = [
  {
    q: 'Is GTA6.Tracker free?',
    a: 'Yes. A free account gives you a public profile, manual stat entry, screenshot scanning and full leaderboard access — forever. Pro ($9.99/mo) adds historical graphs, trend analytics and upcoming crew tools.',
  },
  {
    q: "GTA 6 isn't out yet — what can I do today?",
    a: 'Three things: reserve your username before someone else takes it, explore the platform with demo data so you master it before day one, and lock in the pre-launch Pro price. When the game drops on Nov 19, 2026, you start tracking from minute one.',
  },
  {
    q: 'How do my stats get into the tracker?',
    a: 'Two ways today: quick manual entry, or upload a screenshot of your in-game stats screen and our OCR reads the numbers for you (beta, runs 100% in your browser — nothing is uploaded). Automatic sync is on the roadmap for after launch.',
  },
  {
    q: 'Can I cancel Pro anytime?',
    a: 'Yes. Pro is a simple monthly subscription — cancel in one click from your dashboard and you keep Pro until the end of the billing period. No lock-in, no hidden fees.',
  },
  {
    q: 'Are you affiliated with Rockstar Games?',
    a: 'No. GTA6.Tracker is an independent, community-powered project. Grand Theft Auto and GTA 6 are trademarks of Take-Two Interactive.',
  },
]

function Countdown() {
  const [now, setNow] = useState(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  if (!now) return <div className="h-20" aria-hidden="true" />
  const diff = LAUNCH_TS - now
  if (diff <= 0) {
    return <div className="text-2xl font-black text-cyan-400 neon-text-cyan">GTA 6 IS OUT — start tracking now</div>
  }
  const d = Math.floor(diff / 86_400_000)
  const h = Math.floor((diff % 86_400_000) / 3_600_000)
  const m = Math.floor((diff % 3_600_000) / 60_000)
  const s = Math.floor((diff % 60_000) / 1000)
  const cells = [[d, 'days'], [h, 'hours'], [m, 'min'], [s, 'sec']]
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-5" role="timer" aria-label="Countdown to GTA 6 launch">
      {cells.map(([v, label]) => (
        <div key={label} className="bg-zinc-900/70 border border-zinc-800 rounded-xl px-3 sm:px-5 py-3 min-w-[70px] sm:min-w-[86px]">
          <div className="text-2xl sm:text-4xl font-black tabular-nums text-pink-500 neon-text">{String(v).padStart(2, '0')}</div>
          <div className="text-[10px] sm:text-xs uppercase tracking-widest text-zinc-500 mt-1">{label}</div>
        </div>
      ))}
    </div>
  )
}

function fmtMoney(n) {
  if (n == null) return '—'
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`
  return `$${n}`
}

function LeaderboardPreview({ onJoin }) {
  const router = useRouter()
  const [rows, setRows] = useState([])
  useEffect(() => {
    api('/leaderboard?metric=money')
      .then(r => setRows((r.leaderboard || []).slice(0, 5)))
      .catch(() => {})
  }, [])
  if (rows.length === 0) return null
  return (
    <Card className="bg-zinc-900/70 border-zinc-800 max-w-2xl mx-auto text-left overflow-hidden">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg"><Trophy className="w-5 h-5 text-pink-400" />Live leaderboard</CardTitle>
          <CardDescription>Top players by total money — updated in real time</CardDescription>
        </div>
        <Badge className="bg-cyan-600/20 text-cyan-300 border border-cyan-500/40">LIVE</Badge>
      </CardHeader>
      <CardContent className="p-2 pt-0">
        {rows.map(r => (
          <button key={r.username} onClick={() => router.push(`/player/${encodeURIComponent(r.username)}`)} className="w-full flex items-center gap-4 p-3 rounded-lg hover:bg-zinc-800/60 transition text-left">
            <div className={`text-xl font-black w-8 ${r.rank === 1 ? 'text-yellow-400' : r.rank === 2 ? 'text-zinc-300' : r.rank === 3 ? 'text-orange-400' : 'text-zinc-600'}`}>#{r.rank}</div>
            <div className="flex-1 font-bold">
              @{r.username}
              {r.isPro && <Badge className="ml-2 bg-pink-600/20 text-pink-300 border border-pink-500/40 text-xs">PRO</Badge>}
            </div>
            <div className="font-black text-cyan-400">{fmtMoney(r.value)}</div>
          </button>
        ))}
        <div className="p-3 pt-2">
          <Button onClick={onJoin} variant="outline" className="w-full border-zinc-700 hover:bg-zinc-800">
            Join the leaderboard — it's free <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function LandingInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: session, status } = useSession()
  const me = session?.user

  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [loginOpen, setLoginOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [magicToken, setMagicToken] = useState('')
  const [magicLink, setMagicLink] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [signingIn, setSigningIn] = useState(false)
  const [hasGoogle, setHasGoogle] = useState(false)
  const magicConsumed = useRef(false)

  // Auto-open login if redirected by middleware (?callbackUrl=/dashboard)
  useEffect(() => {
    if (searchParams.get('callbackUrl') && status === 'unauthenticated') {
      setLoginOpen(true)
    }
  }, [searchParams, status])

  // Detect optional Google OAuth provider (enabled server-side via env vars)
  useEffect(() => {
    getProviders().then(p => setHasGoogle(!!p?.google)).catch(() => {})
  }, [])

  // Consume ?magicToken= from a real magic-link email (token is single-use)
  useEffect(() => {
    const t = searchParams.get('magicToken')
    if (!t || status !== 'unauthenticated' || magicConsumed.current) return
    magicConsumed.current = true
    setSigningIn(true)
    signIn('magic-link', { token: t, redirect: false, callbackUrl: '/dashboard' })
      .then(res => {
        if (res?.error) { toast.error('Magic link invalid or expired'); return }
        toast.success('Signed in!')
        router.push(res?.url || '/dashboard')
      })
      .finally(() => setSigningIn(false))
  }, [searchParams, status])

  // Auto-seed demo data (silent)
  useEffect(() => { api('/seed-demo', { method: 'POST' }).catch(() => {}) }, [])

  // Live search
  useEffect(() => {
    if (!q.trim()) { setResults([]); return }
    const t = setTimeout(async () => {
      try {
        const r = await api(`/search?q=${encodeURIComponent(q)}`)
        setResults(r.results || [])
      } catch (e) {}
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  async function requestMagicLink() {
    if (!email.trim()) { toast.error('Enter your email'); return }
    setSending(true)
    try {
      const r = await api('/magic-link', { method: 'POST', body: { email } })
      if (r.mock) {
        setMagicToken(r.token)
        setMagicLink(r.magicLink)
        toast.success('Magic link generated (MOCK mode — click below to sign in)')
      } else {
        setEmailSent(true)
        toast.success('Magic link sent — check your inbox')
      }
    } catch (e) {
      toast.error(e.message)
    } finally { setSending(false) }
  }

  async function finishSignIn() {
    if (!magicToken) return
    setSigningIn(true)
    try {
      const res = await signIn('magic-link', {
        token: magicToken,
        redirect: false,
        callbackUrl: searchParams.get('callbackUrl') || '/dashboard',
      })
      if (res?.error) { toast.error('Sign-in failed: ' + res.error); return }
      toast.success('Signed in!')
      setLoginOpen(false); setMagicLink(''); setMagicToken(''); setEmail('')
      router.push(res?.url || '/dashboard')
    } catch (e) {
      toast.error(e.message)
    } finally { setSigningIn(false) }
  }

  async function logout() {
    await signOut({ redirect: false })
    toast.success('Logged out')
  }

  const openSignup = () => me ? router.push('/dashboard') : setLoginOpen(true)
  const goPro = () => me ? router.push('/dashboard?tab=upgrade') : setLoginOpen(true)

  return (
    <div className="min-h-screen gta-gradient overflow-x-clip">
      <ScrollProgress />
      {/* Nav */}
      <nav className="border-b border-zinc-800/60 backdrop-blur-md sticky top-0 z-40 bg-zinc-950/70">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-pink-500 to-cyan-400 flex items-center justify-center font-black text-black text-lg">6</div>
            <span className="font-black text-xl tracking-tight">GTA6<span className="text-pink-500">.</span>Tracker</span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm text-zinc-400">
            <a href="#leaderboard" className="hover:text-zinc-100 transition">Leaderboard</a>
            <a href="#features" className="hover:text-zinc-100 transition">Features</a>
            <a href="#pricing" className="hover:text-zinc-100 transition">Pricing</a>
            <a href="#faq" className="hover:text-zinc-100 transition">FAQ</a>
          </div>
          <div className="flex items-center gap-3">
            {status === 'loading' ? null : me ? (
              <>
                <Badge variant="outline" className={me.isPro ? 'border-pink-500 text-pink-400' : 'border-zinc-700'}>
                  {me.isPro ? 'PRO' : 'FREE'}
                </Badge>
                <span className="text-sm text-zinc-400 hidden sm:inline">@{me.username}</span>
                {!me.isPro && (
                  <Button size="sm" variant="outline" onClick={goPro} className="border-pink-500/50 text-pink-400 hover:bg-pink-950/40 hidden sm:inline-flex">
                    <Crown className="w-4 h-4 mr-1" /> Go Pro
                  </Button>
                )}
                <Button size="sm" onClick={() => router.push('/dashboard')} className="bg-pink-600 hover:bg-pink-700">Dashboard</Button>
                <Button size="sm" variant="ghost" onClick={logout}>Logout</Button>
              </>
            ) : (
              <Button size="sm" onClick={() => setLoginOpen(true)} className="bg-pink-600 hover:bg-pink-700">
                <LogIn className="w-4 h-4 mr-1" /> Sign in
              </Button>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="container pt-16 pb-14 text-center relative">
        {/* Ambient glows, drifting + parallax on scroll */}
        <div className="absolute inset-0 -z-10" aria-hidden="true">
          <Parallax speed={0.35}><div className="hero-glow hero-glow-pink w-96 h-96 -top-20 -left-24" /></Parallax>
          <Parallax speed={0.2}><div className="hero-glow hero-glow-cyan w-80 h-80 top-32 -right-16" /></Parallax>
        </div>

        <div className="scroll-fade-out">
        <Reveal direction="down">
          <Badge className="mb-6 bg-pink-600/20 text-pink-300 border border-pink-500/40 hover:bg-pink-600/30">
            <Sparkles className="w-3.5 h-3.5 mr-1.5" /> The stat tracker built for GTA 6 — ready before day one
          </Badge>
        </Reveal>
        <Reveal delay={100}>
          <h1 className="text-5xl md:text-7xl font-black tracking-tighter leading-[1.05]">
            Track every <span className="text-pink-500 neon-text">kill</span>,<br />
            every <span className="text-cyan-400 neon-text-cyan">dollar</span>, every heist.
          </h1>
        </Reveal>
        <Reveal delay={200}>
          <p className="mt-6 text-lg text-zinc-400 max-w-2xl mx-auto">
            KD, earnings, missions, heists, global leaderboards — plus historical progression graphs no one else offers. Claim your username now, start tracking at launch.
          </p>
        </Reveal>

        {/* Countdown */}
        <Reveal delay={280} className="mt-8">
          <p className="text-xs uppercase tracking-[0.3em] text-zinc-500 mb-3">GTA 6 launches in</p>
          <Countdown />
        </Reveal>

        {/* Primary CTAs */}
        <Reveal delay={360} className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button size="lg" onClick={openSignup} className="bg-pink-600 hover:bg-pink-700 h-12 px-7 text-base font-bold w-full sm:w-auto">
            {me ? 'Go to dashboard' : 'Claim your free username'} <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
          <Button size="lg" variant="outline" onClick={() => router.push('/player/VinnyLeone')} className="h-12 px-7 border-zinc-700 hover:bg-zinc-800 w-full sm:w-auto">
            See a live profile
          </Button>
        </Reveal>
        <Reveal delay={420}>
          <p className="text-xs text-zinc-600 mt-3">Free forever · No password — magic link sign-in · 10 seconds</p>
        </Reveal>

        {/* Player search */}
        <Reveal delay={480} className="mt-10 max-w-xl mx-auto">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) router.push(`/player/${encodeURIComponent(q.trim())}`) }}
              placeholder="Look up any player by username…"
              className="pl-12 pr-28 h-14 text-base bg-zinc-900/70 border-zinc-700 focus-visible:ring-pink-500"
            />
            <Button
              onClick={() => q.trim() && router.push(`/player/${encodeURIComponent(q.trim())}`)}
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-pink-600 hover:bg-pink-700"
            >
              Look up <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
          {results.length > 0 && (
            <Card className="mt-2 bg-zinc-900/90 border-zinc-800 text-left">
              <CardContent className="p-2">
                {results.map((r) => (
                  <button key={r.username} onClick={() => router.push(`/player/${encodeURIComponent(r.username)}`)} className="w-full flex items-center justify-between p-3 rounded-md hover:bg-zinc-800 transition">
                    <div>
                      <div className="font-semibold">@{r.username}</div>
                      <div className="text-xs text-zinc-500">{r.displayName}</div>
                    </div>
                    {r.isPro && <Badge className="bg-pink-600/20 text-pink-300 border border-pink-500/40">PRO</Badge>}
                  </button>
                ))}
              </CardContent>
            </Card>
          )}
          <p className="text-xs text-zinc-500 mt-3">
            Try: <button onClick={() => router.push('/player/VinnyLeone')} className="underline hover:text-pink-400">VinnyLeone</button>
            {' · '}
            <button onClick={() => router.push('/player/LuciaReyes')} className="underline hover:text-pink-400">LuciaReyes</button>
            {' · '}
            <button onClick={() => router.push('/player/JasonDuval')} className="underline hover:text-pink-400">JasonDuval</button>
          </p>
        </Reveal>
        </div>
      </section>

      {/* Live leaderboard preview (social proof) */}
      <section className="container py-14" id="leaderboard">
        <Reveal>
          <h2 className="text-4xl font-black text-center mb-2">The race has already started</h2>
          <p className="text-center text-zinc-400 mb-8">Players are logging stats right now. Your spot is waiting.</p>
        </Reveal>
        <Reveal direction="zoom" delay={100}>
          <LeaderboardPreview onJoin={openSignup} />
        </Reveal>
      </section>

      {/* How it works */}
      <section className="container py-14">
        <Reveal>
          <h2 className="text-4xl font-black text-center mb-2">Up and running in a minute</h2>
          <p className="text-center text-zinc-400 mb-10">No install, no plugin, no account linking required.</p>
        </Reveal>
        <div className="grid md:grid-cols-3 gap-5 max-w-5xl mx-auto">
          {STEPS.map((s, i) => (
            <Reveal key={i} delay={i * 120}>
              <Card className="h-full bg-zinc-900/60 border-zinc-800 card-lift">
                <CardHeader>
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500/20 to-pink-500/20 flex items-center justify-center mb-2">
                    <s.icon className="w-5 h-5 text-cyan-400" />
                  </div>
                  <CardTitle className="text-lg">{s.title}</CardTitle>
                  <CardDescription className="text-zinc-400">{s.desc}</CardDescription>
                </CardHeader>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="container py-14" id="features">
        <Reveal>
          <h2 className="text-4xl font-black text-center mb-2">Everything a serious player needs</h2>
          <p className="text-center text-zinc-400 mb-10">Built for grinders, crews and completionists.</p>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f, i) => (
            <Reveal key={i} delay={(i % 3) * 100} direction="up">
            <Card className="h-full bg-zinc-900/60 border-zinc-800 hover:border-pink-500/50 card-lift group">
              <CardHeader>
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-pink-500/20 to-cyan-500/20 flex items-center justify-center mb-2 group-hover:from-pink-500/40 group-hover:to-cyan-500/40 transition">
                  <f.icon className="w-5 h-5 text-pink-400" />
                </div>
                <CardTitle className="text-lg">{f.title}</CardTitle>
                <CardDescription className="text-zinc-400">{f.desc}</CardDescription>
              </CardHeader>
            </Card>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Pro value band (mid-funnel monetization) */}
      <section className="container py-14">
        <Reveal direction="zoom">
          <Card className="bg-gradient-to-r from-pink-950/50 via-zinc-900 to-cyan-950/40 border-pink-500/30 overflow-hidden relative">
            <CardContent className="p-8 md:p-12 flex flex-col md:flex-row items-center gap-8">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-500/30 to-cyan-500/30 flex items-center justify-center shrink-0">
                <LineChart className="w-8 h-8 text-pink-400" />
              </div>
              <div className="flex-1 text-center md:text-left">
                <h3 className="text-2xl md:text-3xl font-black mb-2">Serious players don't guess. <span className="text-pink-400">They measure.</span></h3>
                <p className="text-zinc-400">
                  Pro unlocks the one thing no other tracker offers: <b className="text-zinc-200">historical progression graphs</b>. See your KD trend week over week, spot your best grinding hours with EPM analytics, and prove your climb with a shareable profile.
                </p>
              </div>
              <Button size="lg" onClick={goPro} className="bg-pink-600 hover:bg-pink-700 h-12 px-7 font-bold shrink-0">
                <Crown className="w-5 h-5 mr-2" /> Unlock Pro — $9.99/mo
              </Button>
            </CardContent>
          </Card>
        </Reveal>
      </section>

      {/* Pricing */}
      <section className="container py-14" id="pricing">
        <Reveal>
          <h2 className="text-4xl font-black text-center mb-2">Simple pricing</h2>
          <p className="text-center text-zinc-400 mb-10">Start free. Upgrade when you want the edge.</p>
        </Reveal>
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          <Reveal direction="left" delay={100}>
          <Card className="h-full bg-zinc-900/60 border-zinc-800 card-lift flex flex-col">
            <CardHeader>
              <CardTitle className="text-2xl">Free</CardTitle>
              <div className="text-4xl font-black">$0<span className="text-base font-normal text-zinc-500">/mo</span></div>
              <CardDescription>Everything you need to get on the board.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-zinc-300 flex-1 flex flex-col">
              <div>✓ Public profile (/player/name)</div>
              <div>✓ Manual entry + screenshot OCR scan</div>
              <div>✓ Latest snapshot on your profile</div>
              <div>✓ Full leaderboard access</div>
              <div className="text-zinc-600">✗ Historical graphs & trends</div>
              <div className="text-zinc-600">✗ Crew tracking</div>
              <div className="flex-1" />
              <Button onClick={openSignup} variant="outline" className="w-full mt-4 border-zinc-700 hover:bg-zinc-800">
                Create your free profile
              </Button>
            </CardContent>
          </Card>
          </Reveal>
          <Reveal direction="right" delay={200}>
          <Card className="h-full bg-gradient-to-br from-pink-950/40 to-zinc-900 border-pink-500/40 relative card-lift flex flex-col">
            <div className="absolute -top-3 left-6 bg-pink-600 text-white text-xs font-bold px-3 py-1 rounded-full">MOST POPULAR</div>
            <CardHeader>
              <CardTitle className="text-2xl text-pink-400">Pro</CardTitle>
              <div className="text-4xl font-black">$9.99<span className="text-base font-normal text-zinc-500">/mo</span></div>
              <CardDescription className="text-pink-300/80">Pre-launch founding price — lock it in now.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-zinc-200 flex-1 flex flex-col">
              <div>✓ Everything in Free</div>
              <div>✓ <b>Historical snapshots & progression graphs</b></div>
              <div>✓ Advanced analytics (trends, variance, EPM)</div>
              <div>✓ Crew tracking (coming soon)</div>
              <div>✓ Custom alerts (coming soon)</div>
              <div>✓ Priority support</div>
              <div className="flex-1" />
              <Button onClick={goPro} className="w-full mt-4 bg-pink-600 hover:bg-pink-700 font-bold">
                <Crown className="w-4 h-4 mr-2" />{me ? 'Upgrade to Pro' : 'Start free, upgrade in-app'}
              </Button>
              <p className="text-xs text-zinc-500 text-center">Cancel anytime · Secure Stripe checkout</p>
            </CardContent>
          </Card>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="container py-14 max-w-3xl mx-auto" id="faq">
        <Reveal>
          <h2 className="text-4xl font-black text-center mb-10">Questions, answered</h2>
        </Reveal>
        <Reveal delay={100}>
          <Accordion type="single" collapsible className="w-full">
            {FAQ.map((item, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="border-zinc-800">
                <AccordionTrigger className="text-left font-bold hover:text-pink-400 hover:no-underline">{item.q}</AccordionTrigger>
                <AccordionContent className="text-zinc-400">{item.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </section>

      {/* Final CTA */}
      <section className="container py-16">
        <Reveal direction="zoom">
          <div className="text-center max-w-2xl mx-auto">
            <Lock className="w-8 h-8 text-cyan-400 mx-auto mb-4" />
            <h2 className="text-4xl md:text-5xl font-black tracking-tight mb-4">
              Your username won't wait for <span className="text-pink-500 neon-text">launch day</span>.
            </h2>
            <p className="text-zinc-400 mb-8">Handles are unique and first come, first served. Reserve yours now — it takes 10 seconds and it's free forever.</p>
            <Button size="lg" onClick={openSignup} className="bg-pink-600 hover:bg-pink-700 h-14 px-10 text-lg font-bold">
              {me ? 'Go to my dashboard' : 'Reserve my username'} <ChevronRight className="w-5 h-5 ml-1" />
            </Button>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-zinc-800 mt-6">
        <div className="container py-10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-pink-500 to-cyan-400 flex items-center justify-center font-black text-black">6</div>
              <span className="font-black tracking-tight">GTA6<span className="text-pink-500">.</span>Tracker</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-zinc-400">
              <a href="#leaderboard" className="hover:text-zinc-100 transition">Leaderboard</a>
              <a href="#features" className="hover:text-zinc-100 transition">Features</a>
              <a href="#pricing" className="hover:text-zinc-100 transition">Pricing</a>
              <a href="#faq" className="hover:text-zinc-100 transition">FAQ</a>
            </div>
          </div>
          <p className="text-center text-xs text-zinc-600 mt-8">
            Not affiliated with Rockstar Games. Grand Theft Auto and GTA 6 are trademarks of Take-Two Interactive. · GTA6.Tracker is an independent community project.
          </p>
        </div>
      </footer>

      {/* Login Modal */}
      <Dialog open={loginOpen} onOpenChange={(o) => { setLoginOpen(o); if (!o) { setMagicLink(''); setMagicToken(''); setEmail(''); setEmailSent(false) } }}>
        <DialogContent className="bg-zinc-950 border-zinc-800">
          <DialogHeader>
            <DialogTitle className="text-2xl">Sign in</DialogTitle>
            <DialogDescription>No password. We email you a one-time magic link.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {hasGoogle && !emailSent && !magicToken && (
              <>
                <Button
                  variant="outline"
                  onClick={() => signIn('google', { callbackUrl: searchParams.get('callbackUrl') || '/dashboard' })}
                  className="w-full border-zinc-700 hover:bg-zinc-800"
                >
                  <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
                  </svg>
                  Continue with Google
                </Button>
                <div className="flex items-center gap-3 text-xs text-zinc-600">
                  <div className="flex-1 h-px bg-zinc-800" /> or <div className="flex-1 h-px bg-zinc-800" />
                </div>
              </>
            )}
            {emailSent ? (
              <Card className="bg-zinc-900/70 border-cyan-500/30">
                <CardContent className="p-4 space-y-2 text-center">
                  <p className="font-bold">Check your inbox 📬</p>
                  <p className="text-sm text-zinc-400">We sent a sign-in link to <span className="text-cyan-400">{email}</span>. It expires in 15 minutes.</p>
                  <Button variant="ghost" size="sm" onClick={() => setEmailSent(false)} className="text-zinc-400">Use a different email</Button>
                </CardContent>
              </Card>
            ) : (
            <>
            <Input
              type="email"
              placeholder="you@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !magicToken) requestMagicLink() }}
              className="bg-zinc-900 border-zinc-700"
              disabled={sending || !!magicToken}
            />
            {!magicToken ? (
              <Button onClick={requestMagicLink} disabled={sending} className="w-full bg-pink-600 hover:bg-pink-700">
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send magic link'}
              </Button>
            ) : (
              <Card className="bg-zinc-900/70 border-pink-500/30">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs text-zinc-400">MOCK mode — your magic link:</p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-black/60 px-2 py-1 rounded flex-1 truncate">{magicLink}</code>
                    <Button size="icon" variant="ghost" onClick={() => { navigator.clipboard.writeText(magicLink); toast.success('Copied') }}><Copy className="w-4 h-4" /></Button>
                  </div>
                  <Button onClick={finishSignIn} disabled={signingIn} className="w-full bg-cyan-500 hover:bg-cyan-600 text-black font-bold">
                    {signingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : (<><ExternalLink className="w-4 h-4 mr-2" /> Sign in with this link</>)}
                  </Button>
                </CardContent>
              </Card>
            )}
            </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function Landing() {
  return (
    <Suspense fallback={<div className="min-h-screen gta-gradient" />}>
      <LandingInner />
    </Suspense>
  )
}
