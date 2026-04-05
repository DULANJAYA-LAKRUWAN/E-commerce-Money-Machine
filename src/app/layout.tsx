import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

const inter = Inter({ 
  subsets: ["latin"],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: {
    template: '%s | ProductShot AI',
    default: 'ProductShot AI — Cinematic Product Photography',
  },
  description: "Transform your raw product photos into cinematic advertisements with AI. Professional studio lighting, backgrounds, and shadows in seconds.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  openGraph: {
    title: 'ProductShot AI',
    description: 'Cinematic Product Photography for E-commerce',
    type: 'website',
  }
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} scroll-smooth antialiased`}>
      <body className="min-h-screen bg-white text-zinc-950 selection:bg-black selection:text-white">
        {children}
      </body>
    </html>
  );
}
