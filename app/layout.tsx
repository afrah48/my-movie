import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Astra Film Festival',
  description: 'Official Astra Film Festival Platform',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
