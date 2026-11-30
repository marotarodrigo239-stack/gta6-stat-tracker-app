'use client'

import { useEffect, useRef, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Plus, Trophy, TrendingUp, Sparkles, Lock, Check, Crown, RefreshCw, LogOut, ExternalLink, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { Reveal, ScrollProgress } from '@/components/animate'
import OcrScan from '@/components/ocr-scan'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

function fmtMoney(n) {
  if (n == null) return '—'
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`
  return `$${n}`
}

function DashboardInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialTab = searchParams.get('tab') || 'overview'

  // NextAuth session (middleware ensures we are authenticated by the time we get here)
  const { data: session, status, update } = useSession()
  const me = session?.user

  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState(initialTab)
  const [latest, setLatest] = useState(null)
  const [history, setHistory] = useState([])
  const [leaderboard, setLeaderboard] = useState([])
  const [lbMetric, setLbMetric] = useState('money')

  useEffect(() => {
    if (status === 'loading') return
    if (status === 'unauthenticated') { router.push('/?callbackUrl=/dashboard'); return }
    loadAll()
  }, [status])

  // Returning from real Stripe Checkout (?session_id=cs_...): verify and unlock Pro
  const stripeConfirmed = useRef(false)
  useEffect(() => {
    const sid = searchParams.get('session_id')
    if (!sid || status !== 'authenticated' || stripeConfirmed.current) return
    stripeConfirmed.current = true
    api('/billing/confirm', { method: 'POST', body: { sessionId: sid } })
      .then(async () => {
        await update()
        toast.success('Welcome to PRO! 🎉 All features unlocked.')
      })
      .catch(e => toast.error(e.message))
      .finally(() => router.replace('/dashboard?tab=upgrade'))
  }, [searchParams, status])

  useEffect(() => { loadLeaderboard() }, [lbMetric])

  async function loadAll() {
    setLoading(true)
    try {
      const m = await api('/stats/me')
      setLatest(m.latest)
      const h = await api('/stats/history')
      setHistory(h.snapshots || [])
      await loadLeaderboard()
    } catch (e) {
      if (e.status === 401) { router.push('/'); return }
      toast.error(e.message)
    } finally { setLoading(false) }
  }

  async function loadLeaderboard() {
    try {
      const r = await api(`/leaderboard?metric=${lbMetric}`)
      setLeaderboard(r.leaderboard || [])
    } catch (e) {}
  }

  async function logout() {
    await signOut({ redirect: false })
    router.push('/')
  }

  if (loading || status === 'loading') return (
    <div className="min-h-screen gta-gradient flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-pink-500" />
    </div>
  )

  return (
    <div className="min-h-screen gta-gradient">
      <ScrollProgress />
      <nav className="border-b border-zinc-800/60 backdrop-blur-md bg-zinc-950/70 sticky top-0 z-30">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => router.push('/')}><ArrowLeft className="w-4 h-4 mr-2" />Home</Button>
            <div className="text-sm text-zinc-400 hidden sm:block">Signed in as <span className="text-pink-400">@{me?.username}</span></div>
          </div>
          <div className="flex items-center gap-2">
            <Badge className={me?.isPro ? 'bg-pink-600/20 text-pink-300 border border-pink-500/40' : 'bg-zinc-800 text-zinc-300'}>
              {me?.isPro ? (<><Crown className="w-3 h-3 mr-1" />PRO</>) : 'FREE'}
            </Badge>
            <Button size="sm" variant="ghost" onClick={() => router.push(`/player/${me?.username}`)}><ExternalLink className="w-4 h-4 mr-1" />Public profile</Button>
            <Button size="sm" variant="ghost" onClick={logout}><LogOut className="w-4 h-4" /></Button>
          </div>
        </div>
      </nav>

      <div className="container py-8">
        <Reveal>
          <h1 className="text-3xl font-black mb-1">Your GTA 6 command center</h1>
          <p className="text-zinc-400 mb-6">Log snapshots, track progress, climb the leaderboards.</p>
        </Reveal>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="bg-zinc-900 border border-zinc-800">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="add">Add snapshot</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
            <TabsTrigger value="upgrade">{me?.isPro ? 'Manage' : 'Upgrade'}</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4 mt-6">
            {!latest ? (
              <Card className="bg-zinc-900 border-zinc-800">
                <CardContent className="p-10 text-center">
                  <p className="text-zinc-400 mb-4">No snapshot yet. Add your first one to start tracking!</p>
                  <Button onClick={() => setTab('add')} className="bg-pink-600 hover:bg-pink-700"><Plus className="w-4 h-4 mr-1" />Add snapshot</Button>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Reveal delay={0}><Metric label="Total Money" value={fmtMoney(latest.money)} color="text-cyan-400" /></Reveal>
                  <Reveal delay={80}><Metric label="KD Ratio" value={latest.kd?.toFixed(2)} color="text-pink-400" /></Reveal>
                  <Reveal delay={160}><Metric label="Rank (RP)" value={latest.rp?.toFixed(0)} color="text-cyan-400" /></Reveal>
                  <Reveal delay={240}><Metric label="EPM" value={fmtMoney(latest.epm) + '/h'} color="text-pink-400" /></Reveal>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <Reveal direction="left"><Metric label="Missions" value={`${latest.missionsSuccess}/${latest.missionsCompleted}`} sub={`${((latest.missionsSuccess / Math.max(1, latest.missionsCompleted)) * 100).toFixed(0)}% success`} /></Reveal>
                  <Reveal direction="right"><Metric label="Heists" value={`${latest.heistsSuccess}/${latest.heistsCompleted}`} sub={`${((latest.heistsSuccess / Math.max(1, latest.heistsCompleted)) * 100).toFixed(0)}% success`} /></Reveal>
                </div>

                <Reveal direction="zoom">
                <Card className="bg-zinc-900 border-zinc-800">
                  <CardHeader className="flex-row items-center justify-between">
                    <div>
                      <CardTitle>Historical progression</CardTitle>
                      <CardDescription>Your stats over time — the killer Pro feature</CardDescription>
                    </div>
                    {me?.isPro && <Badge className="bg-pink-600/20 text-pink-300 border border-pink-500/40"><Crown className="w-3 h-3 mr-1" />Pro</Badge>}
                  </CardHeader>
                  <CardContent>
                    {history.length < 2 ? (
                      <div className="text-center text-zinc-500 py-10">Add at least 2 snapshots to see the progression chart.</div>
                    ) : me?.isPro ? (
                      <HistoryChart snaps={history} />
                    ) : (
                      <div className="relative">
                        <div className="blur-sm pointer-events-none opacity-60"><HistoryChart snaps={history} /></div>
                        <div className="absolute inset-0 flex items-center justify-center flex-col gap-3">
                          <Lock className="w-10 h-10 text-pink-400" />
                          <p className="text-lg font-bold">Unlock historical graphs</p>
                          <Button onClick={() => setTab('upgrade')} className="bg-pink-600 hover:bg-pink-700"><Crown className="w-4 h-4 mr-1" />Upgrade to Pro</Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
                </Reveal>
              </>
            )}
          </TabsContent>

          <TabsContent value="add" className="mt-6">
            <Reveal><AddSnapshot onDone={() => { toast.success('Snapshot saved'); setTab('overview'); loadAll() }} latest={latest} /></Reveal>
          </TabsContent>

          <TabsContent value="history" className="mt-6">
            <Reveal>
            <Card className="bg-zinc-900 border-zinc-800">
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>All snapshots ({history.length})</CardTitle>
                <Button size="sm" variant="outline" onClick={loadAll} className="border-zinc-700"><RefreshCw className="w-4 h-4 mr-1" />Refresh</Button>
              </CardHeader>
              <CardContent>
                {history.length === 0 ? (
                  <div className="text-center text-zinc-500 py-10">No snapshots yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-zinc-500 text-xs uppercase">
                        <tr className="border-b border-zinc-800">
                          <th className="text-left py-2">Date</th>
                          <th className="text-right">Money</th>
                          <th className="text-right">KD</th>
                          <th className="text-right">RP</th>
                          <th className="text-right">EPM</th>
                          <th className="text-right">Miss.</th>
                          <th className="text-right">Heists</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...history].reverse().map(s => (
                          <tr key={s.id} className="border-b border-zinc-800/60 hover:bg-zinc-800/40">
                            <td className="py-2">{new Date(s.capturedAt).toLocaleString()}</td>
                            <td className="text-right text-cyan-400">{fmtMoney(s.money)}</td>
                            <td className="text-right text-pink-400">{s.kd?.toFixed(2)}</td>
                            <td className="text-right">{s.rp?.toFixed(0)}</td>
                            <td className="text-right">{fmtMoney(s.epm)}</td>
                            <td className="text-right">{s.missionsCompleted}</td>
                            <td className="text-right">{s.heistsCompleted}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
            </Reveal>
          </TabsContent>

          <TabsContent value="leaderboard" className="mt-6">
            <Reveal>
            <Card className="bg-zinc-900 border-zinc-800">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2"><Trophy className="w-5 h-5 text-pink-400" />Global leaderboard</CardTitle>
                  <CardDescription>Top 20 players</CardDescription>
                </div>
                <Select value={lbMetric} onValueChange={setLbMetric}>
                  <SelectTrigger className="w-48 bg-zinc-900 border-zinc-700"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="money">Total Money</SelectItem>
                    <SelectItem value="kd">KD Ratio</SelectItem>
                    <SelectItem value="rp">Rank (RP)</SelectItem>
                    <SelectItem value="epm">EPM</SelectItem>
                  </SelectContent>
                </Select>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {leaderboard.map(r => (
                    <button key={r.username} onClick={() => router.push(`/player/${r.username}`)} className="w-full flex items-center gap-4 p-3 rounded-lg hover:bg-zinc-800/60 transition text-left">
                      <div className={`text-2xl font-black w-10 ${r.rank === 1 ? 'text-yellow-400' : r.rank === 2 ? 'text-zinc-300' : r.rank === 3 ? 'text-orange-400' : 'text-zinc-600'}`}>#{r.rank}</div>
                      <div className="flex-1">
                        <div className="font-bold flex items-center gap-2">
                          @{r.username}
                          {r.isPro && <Badge className="bg-pink-600/20 text-pink-300 border border-pink-500/40 text-xs">PRO</Badge>}
                          {r.username === me?.username && <Badge className="bg-cyan-600/20 text-cyan-300 border border-cyan-500/40 text-xs">you</Badge>}
                        </div>
                        <div className="text-xs text-zinc-500">{r.displayName}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-lg text-pink-400">
                          {r.metric === 'money' || r.metric === 'epm' ? fmtMoney(r.value) : Number(r.value).toFixed(r.metric === 'kd' ? 2 : 0)}
                        </div>
                        <div className="text-xs text-zinc-500">{r.metric}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
            </Reveal>
          </TabsContent>

          <TabsContent value="upgrade" className="mt-6">
            <Reveal direction="zoom"><UpgradePanel me={me} onUpdate={update} /></Reveal>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

export default function Dashboard() {
  return (
    <Suspense fallback={<div className="min-h-screen gta-gradient" />}>
      <DashboardInner />
    </Suspense>
  )
}

function Metric({ label, value, color = 'text-zinc-100', sub }) {
  return (
    <Card className="h-full bg-zinc-900 border-zinc-800 card-lift">
      <CardContent className="p-5">
        <div className="text-xs text-zinc-500 mb-1">{label}</div>
        <div className={`text-3xl font-black ${color}`}>{value}</div>
        {sub && <div className="text-xs text-zinc-500 mt-1">{sub}</div>}
      </CardContent>
    </Card>
  )
}

function HistoryChart({ snaps }) {
  const data = snaps.map(s => ({
    date: new Date(s.capturedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    money: s.money, kd: s.kd, rp: s.rp,
  }))
  return (
    <div className="w-full h-72">
      <ResponsiveContainer>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          <XAxis dataKey="date" stroke="#71717a" fontSize={12} />
          <YAxis yAxisId="left" stroke="#ff0080" fontSize={12} />
          <YAxis yAxisId="right" orientation="right" stroke="#00d4ff" fontSize={12} />
          <Tooltip contentStyle={{ background: '#09090b', border: '1px solid #27272a', borderRadius: 8 }} />
          <Legend />
          <Line yAxisId="left" type="monotone" dataKey="money" stroke="#ff0080" strokeWidth={2} dot={false} name="Money" />
          <Line yAxisId="right" type="monotone" dataKey="kd" stroke="#00d4ff" strokeWidth={2} dot={false} name="KD" />
          <Line yAxisId="right" type="monotone" dataKey="rp" stroke="#a855f7" strokeWidth={2} dot={false} name="RP" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function AddSnapshot({ onDone, latest }) {
  const [form, setForm] = useState({
    money: latest?.money || 0,
    epm: latest?.epm || 0,
    rp: latest?.rp || 0,
    playerKills: latest?.playerKills || 0,
    playerDeaths: latest?.playerDeaths || 0,
    missionsCompleted: latest?.missionsCompleted || 0,
    missionsSuccess: latest?.missionsSuccess || 0,
    heistsCompleted: latest?.heistsCompleted || 0,
    heistsSuccess: latest?.heistsSuccess || 0,
  })
  const [saving, setSaving] = useState(false)
  const update = (k, v) => setForm(f => ({ ...f, [k]: v }))
  async function save() {
    setSaving(true)
    try { await api('/stats/snapshot', { method: 'POST', body: form }); onDone?.() }
    catch (e) { toast.error(e.message) }
    finally { setSaving(false) }
  }
  function fillDemo() {
    const base = latest || {}
    setForm({
      money: (base.money || 500_000) + 150_000 + Math.floor(Math.random() * 100000),
      epm: 100_000 + Math.floor(Math.random() * 80_000),
      rp: (base.rp || 50) + 2 + Math.random() * 3,
      playerKills: (base.playerKills || 500) + 20 + Math.floor(Math.random() * 30),
      playerDeaths: (base.playerDeaths || 300) + 10 + Math.floor(Math.random() * 15),
      missionsCompleted: (base.missionsCompleted || 30) + 3,
      missionsSuccess: (base.missionsSuccess || 25) + 2,
      heistsCompleted: (base.heistsCompleted || 4) + 1,
      heistsSuccess: (base.heistsSuccess || 3) + 1,
    })
    toast.success('Demo values filled — click Save snapshot')
  }
  return (
    <Card className="bg-zinc-900 border-zinc-800">
      <CardHeader>
        <CardTitle>Log a new snapshot</CardTitle>
        <CardDescription>Enter your current stats — manually or by scanning a screenshot</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <OcrScan onExtract={(fields) => setForm(f => ({ ...f, ...fields }))} />
        <div className="grid md:grid-cols-3 gap-4">
          <Field label="Total Money ($)" value={form.money} onChange={v => update('money', Number(v))} type="number" />
          <Field label="EPM ($/h)" value={form.epm} onChange={v => update('epm', Number(v))} type="number" />
          <Field label="Rank / RP" value={form.rp} onChange={v => update('rp', Number(v))} type="number" />
          <Field label="Player Kills" value={form.playerKills} onChange={v => update('playerKills', Number(v))} type="number" />
          <Field label="Player Deaths" value={form.playerDeaths} onChange={v => update('playerDeaths', Number(v))} type="number" />
          <div className="flex flex-col justify-end">
            <Label className="text-xs text-zinc-500 mb-2">KD (auto)</Label>
            <div className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-md text-pink-400 font-bold">
              {form.playerDeaths > 0 ? (form.playerKills / form.playerDeaths).toFixed(2) : form.playerKills.toFixed(2)}
            </div>
          </div>
          <Field label="Missions Completed" value={form.missionsCompleted} onChange={v => update('missionsCompleted', Number(v))} type="number" />
          <Field label="Missions Success" value={form.missionsSuccess} onChange={v => update('missionsSuccess', Number(v))} type="number" />
          <Field label="Heists Completed" value={form.heistsCompleted} onChange={v => update('heistsCompleted', Number(v))} type="number" />
          <Field label="Heists Success" value={form.heistsSuccess} onChange={v => update('heistsSuccess', Number(v))} type="number" />
        </div>
        <div className="flex gap-3 pt-2">
          <Button onClick={save} disabled={saving} className="bg-pink-600 hover:bg-pink-700">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : (<><Plus className="w-4 h-4 mr-1" />Save snapshot</>)}
          </Button>
          <Button variant="outline" onClick={fillDemo} className="border-zinc-700"><Sparkles className="w-4 h-4 mr-1" />Fill with demo values</Button>
        </div>
      </CardContent>
    </Card>
  )
}

function Field({ label, value, onChange, type = 'text' }) {
  return (
    <div>
      <Label className="text-xs text-zinc-500">{label}</Label>
      <Input type={type} value={value} onChange={e => onChange(e.target.value)} className="mt-1 bg-zinc-950 border-zinc-800" />
    </div>
  )
}

function UpgradePanel({ me, onUpdate }) {
  const [processing, setProcessing] = useState(false)
  const [stripeLive, setStripeLive] = useState(false)
  useEffect(() => { api('/config').then(c => setStripeLive(!!c.stripeLive)).catch(() => {}) }, [])
  async function upgrade() {
    setProcessing(true)
    try {
      const cs = await api('/billing/checkout', { method: 'POST' })
      if (!cs.mock) {
        // Real Stripe: redirect to hosted Checkout; /billing/confirm runs on return
        window.location.href = cs.url
        return
      }
      toast.info('MOCK Stripe checkout — simulating payment…')
      await new Promise(r => setTimeout(r, 1200))
      await api('/billing/confirm', { method: 'POST', body: { sessionId: cs.sessionId } })
      // Refresh NextAuth session: triggers JWT callback with trigger='update' → re-reads isPro from DB
      await onUpdate?.()
      toast.success('Welcome to PRO! 🎉 All features unlocked.')
    } catch (e) { toast.error(e.message) }
    finally { setProcessing(false) }
  }
  async function downgrade() {
    setProcessing(true)
    try {
      await api('/billing/downgrade', { method: 'POST' })
      await onUpdate?.()
      toast.success('Downgraded to Free')
    } catch (e) { toast.error(e.message) }
    finally { setProcessing(false) }
  }
  if (me?.isPro) {
    return (
      <Card className="bg-gradient-to-br from-pink-950/40 to-zinc-900 border-pink-500/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Crown className="w-6 h-6 text-pink-400" />You're PRO!</CardTitle>
          <CardDescription>All premium features are unlocked.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <FeatureLine ok>Historical snapshots & graphs</FeatureLine>
          <FeatureLine ok>Advanced analytics</FeatureLine>
          <FeatureLine ok>Crew tracking (coming soon)</FeatureLine>
          <FeatureLine ok>Custom alerts (coming soon)</FeatureLine>
          <Button variant="outline" onClick={downgrade} disabled={processing} className="mt-4 border-zinc-700">Downgrade to Free (testing)</Button>
        </CardContent>
      </Card>
    )
  }
  return (
    <Card className="bg-gradient-to-br from-pink-950/40 to-zinc-900 border-pink-500/40 max-w-2xl">
      <CardHeader>
        <CardTitle className="text-3xl">Go <span className="text-pink-400">PRO</span></CardTitle>
        <CardDescription>Unlock historical analytics — the edge every serious player needs.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="text-5xl font-black">$9.99<span className="text-lg font-normal text-zinc-500">/mo</span></div>
        {!stripeLive && <div className="text-xs text-pink-300 bg-pink-950/40 border border-pink-500/30 rounded px-2 py-1 inline-block">MOCK MODE · No real payment</div>}
        <div className="pt-4 space-y-2">
          <FeatureLine ok>Historical snapshots & graphs</FeatureLine>
          <FeatureLine ok>Advanced analytics (trends, variance)</FeatureLine>
          <FeatureLine ok>Crew tracking (coming soon)</FeatureLine>
          <FeatureLine ok>Custom alerts (coming soon)</FeatureLine>
          <FeatureLine ok>Priority support</FeatureLine>
        </div>
        <Button onClick={upgrade} disabled={processing} size="lg" className="w-full mt-6 bg-pink-600 hover:bg-pink-700 h-12">
          {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : (<><Crown className="w-5 h-5 mr-2" />{stripeLive ? 'Upgrade now' : 'Upgrade now (mock)'}</>)}
        </Button>
      </CardContent>
    </Card>
  )
}

function FeatureLine({ ok, children }) {
  return (
    <div className="flex items-center gap-2">
      {ok ? <Check className="w-4 h-4 text-pink-400" /> : <Lock className="w-4 h-4 text-zinc-500" />}
      <span className={ok ? '' : 'text-zinc-500'}>{children}</span>
    </div>
  )
}
