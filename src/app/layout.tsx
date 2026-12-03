import type { Metadata } from 'next'
import { IBM_Plex_Mono, Newsreader } from 'next/font/google'
import localFont from 'next/font/local'
import './globals.css'
import '@/renderer/fonts.css'
import '@/renderer/newspaper.css'
import '@/renderer/weather.css'

export const metadata: Metadata = {
  title: 'Wedding Gazette',
  description: 'Design a personalized newspaper for your wedding.',
}

const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', display: 'swap' })
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono', display: 'swap' })
// Libre Franklin from the installed @fontsource files, under its own family name so the printed page's
// Libre Franklin (renderer/fonts.css: 600 and 800 only) keeps rendering exactly as before.
// (next/font needs literal options, so the four weights are spelled out.)
const franklin = localFont({
  src: [
    { path: '../../node_modules/@fontsource/libre-franklin/files/libre-franklin-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../../node_modules/@fontsource/libre-franklin/files/libre-franklin-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../../node_modules/@fontsource/libre-franklin/files/libre-franklin-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../../node_modules/@fontsource/libre-franklin/files/libre-franklin-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-franklin',
  display: 'swap',
})

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${newsreader.variable} ${plexMono.variable} ${franklin.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  )
}
