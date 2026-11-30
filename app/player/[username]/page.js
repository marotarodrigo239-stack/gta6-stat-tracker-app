'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Crosshair, DollarSign, Shield, TrendingUp, Trophy, Lock, Sparkles } from 'lucide-react'
import { api } from '@/lib/api'
import { Reveal, ScrollProgress } from '@/components/animate'

function fmtMoney(n) {
  if (n == null) return '—'
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`
  return `$${n}`
}

export default function PublicProfile() {
  const { username } = useParams()
  const router = useRouter()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState(null)

  useEffect(() => {
    setLoading(true)
    api(`/users/${username}`, { auth: false })
      .then(setData).catch(e => setErr(e.message))
      .finally(() => setLoading(false))
  }, [username])

  return (
    <div className="min-h-screen gta-gradient">
      <ScrollProgress />
      <nav className="border-b border-zinc-800/60 backdrop-blur-md bg-zinc-950/70">
        <div className="container flex items-center justify-between h-16">
          <Button variant="ghost" size="sm" onClick={() => router.push('/')}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
          <Button size="sm" onClick={() => router.push('/dashboard')} className="bg-pink-600 hover:bg-pink-700">My dashboard</Button>
        </div>
      </nav>

      <div className="container py-10">
        {loading && <Skeleton className="h-32 w-full bg-zinc-900" />}
        {err && (
          <Card className="bg-zinc-900 border-zinc-800 max-w-lg mx-auto text-center">
            <CardContent className="p-10">
              <h2 className="text-2xl font-bold mb-2">Player not found</h2>
              <p className="text-zinc-400 mb-4">No GTA 6 profile for <span className="text-pink-400">@{username}</span> yet.</p>
              <Button onClick={() => router.push('/')} className="bg-pink-600 hover:bg-pink-700">Go back</Button>
            </CardContent>
          </Card>
        )}
        {data && (
          <>
            {/* Header */}
            <Reveal className="flex flex-col md:flex-row md:items-center gap-6 mb-8">
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-pink-500 to-cyan-400 flex items-center justify-center text-4xl font-black text-black">
                {data.user.username.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-4xl font-black">@{data.user.username}</h1>
                  {data.user.isPro && <Badge className="bg-pink-600/20 text-pink-300 border border-pink-500/40"><Sparkles className="w-3 h-3 mr-1" />PRO</Badge>}
                </div>
                <p className="text-zinc-400 mt-1">{data.user.displayName}</p>
                <p className="text-xs text-zinc-500 mt-1">{data.totalSnapshots} snapshot{data.totalSnapshots !== 1 && 's'} recorded</p>
              </div>
            </Reveal>

            {!data.latest ? (
              <Card className="bg-zinc-900 border-zinc-800">
                <CardContent className="p-10 text-center">
                  <p className="text-zinc-400">No stats recorded yet.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <Reveal delay={0}><StatCard icon={DollarSign} label="Total Money" value={fmtMoney(data.latest.money)} color="text-cyan-400" /></Reveal>
                  <Reveal delay={80}><StatCard icon={Crosshair} label="KD Ratio" value={data.latest.kd?.toFixed(2)} color="text-pink-400" /></Reveal>
                  <Reveal delay={160}><StatCard icon={TrendingUp} label="Rank (RP)" value={data.latest.rp?.toFixed(0)} color="text-cyan-400" /></Reveal>
                  <Reveal delay={240}><StatCard icon={Trophy} label="EPM" value={fmtMoney(data.latest.epm) + '/h'} color="text-pink-400" /></Reveal>
                </div>
                <div className="grid md:grid-cols-2 gap-4 mb-6">
                  <Reveal direction="left">
                  <Card className="h-full bg-zinc-900 border-zinc-800 card-lift">
                    <CardHeader><CardTitle className="text-base text-zinc-400">Missions</CardTitle></CardHeader>
                    <CardContent>
                      <div className="text-3xl font-black">{data.latest.missionsCompleted}</div>
                      <div className="text-xs text-zinc-500 mt-1">
                        {data.latest.missionsSuccess} success · {((data.latest.missionsSuccess / Math.max(1, data.latest.missionsCompleted)) * 100).toFixed(0)}% rate
                      </div>
                    </CardContent>
                  </Card>
                  </Reveal>
                  <Reveal direction="right">
                  <Card className="h-full bg-zinc-900 border-zinc-800 card-lift">
                    <CardHeader><CardTitle className="text-base text-zinc-400">Heists</CardTitle></CardHeader>
                    <CardContent>
                      <div className="text-3xl font-black">{data.latest.heistsCompleted}</div>
                      <div className="text-xs text-zinc-500 mt-1">
                        {data.latest.heistsSuccess} success · {((data.latest.heistsSuccess / Math.max(1, data.latest.heistsCompleted)) * 100).toFixed(0)}% rate
                      </div>
                    </CardContent>
                  </Card>
                  </Reveal>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <Reveal direction="left">
                  <Card className="h-full bg-zinc-900 border-zinc-800 card-lift">
                    <CardHeader><CardTitle className="text-base text-zinc-400">Player kills</CardTitle></CardHeader>
                    <CardContent><div className="text-3xl font-black text-pink-400">{data.latest.playerKills}</div></CardContent>
                  </Card>
                  </Reveal>
                  <Reveal direction="right">
                  <Card className="h-full bg-zinc-900 border-zinc-800 card-lift">
                    <CardHeader><CardTitle className="text-base text-zinc-400">Player deaths</CardTitle></CardHeader>
                    <CardContent><div className="text-3xl font-black text-cyan-400">{data.latest.playerDeaths}</div></CardContent>
                  </Card>
                  </Reveal>
                </div>

                {/* Paywall teaser */}
                <Reveal direction="zoom">
                <Card className="mt-8 bg-gradient-to-br from-pink-950/40 to-zinc-900 border-pink-500/40">
                  <CardContent className="p-6 flex items-center gap-4">
                    <Lock className="w-8 h-8 text-pink-400 shrink-0" />
                    <div className="flex-1">
                      <h3 className="font-bold text-lg">Historical graphs are Pro-only</h3>
                      <p className="text-sm text-zinc-400">See how @{data.user.username}'s KD, money and rank evolved over time. Unlock historical analytics from your own dashboard.</p>
                    </div>
                    <Button onClick={() => router.push('/dashboard?tab=upgrade')} className="bg-pink-600 hover:bg-pink-700">Go Pro</Button>
                  </CardContent>
                </Card>
                </Reveal>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <Card className="h-full bg-zinc-900 border-zinc-800 card-lift">
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-xs text-zinc-500 mb-2">
          <Icon className={`w-4 h-4 ${color}`} />{label}
        </div>
        <div className={`text-3xl font-black ${color}`}>{value}</div>
      </CardContent>
    </Card>
  )
}
