import './globals.css'
import { Toaster } from 'sonner'
import Providers from './providers'

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3100'

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title: 'GTA6 Stat Tracker — KD, earnings, heists & leaderboards for GTA 6',
  description: 'The #1 community stat tracker for Grand Theft Auto 6. Claim your username before launch, track KD, money and heists, climb global leaderboards. Free profile — Pro analytics with historical progression graphs.',
  keywords: ['GTA 6', 'GTA VI', 'stat tracker', 'GTA 6 stats', 'KD tracker', 'leaderboard', 'Grand Theft Auto 6'],
  openGraph: {
    title: 'GTA6 Stat Tracker — Track every kill, every dollar, every heist',
    description: 'Claim your username before GTA 6 launches. KD, earnings, heists, global leaderboards and historical progression graphs.',
    url: BASE_URL,
    siteName: 'GTA6.Tracker',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GTA6 Stat Tracker — Track every kill, every dollar, every heist',
    description: 'Claim your username before GTA 6 launches. KD, earnings, heists, leaderboards and Pro progression graphs.',
  },
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <head>
        <script dangerouslySetInnerHTML={{__html:'window.addEventListener("error",function(e){if(e.error instanceof DOMException&&e.error.name==="DataCloneError"&&e.message&&e.message.includes("PerformanceServerTiming")){e.stopImmediatePropagation();e.preventDefault()}},true);'}} />
      </head>
      <body className="bg-zinc-950 text-zinc-100 antialiased">
        <Providers>{children}</Providers>
        <Toaster position="top-right" theme="dark" richColors />
      </body>
    </html>
  )
}
