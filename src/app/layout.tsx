import type { Metadata } from 'next'
import './globals.css'
import '@/renderer/fonts.css'
import '@/renderer/newspaper.css'

export const metadata: Metadata = {
  title: 'Wedding Gazette',
  description: 'Design a personalized newspaper for your wedding.',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  )
}
