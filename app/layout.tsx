import type { Metadata, Viewport } from 'next';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/pixelify-sans/500.css';
import './globals.css';
import SwRegister from './SwRegister';

const shareTitle = 'REPBOUND: Every rep shapes your legend';
const shareDescription = 'A fantasy RPG where your real workouts forge a living hero.';
const shareImage = '/og-image.png';

export const metadata: Metadata = {
  metadataBase: new URL('https://repbound.vercel.app'),
  openGraph: {
    type: 'website', url: '/', siteName: 'REPBOUND', locale: 'en_AU',
    title: shareTitle, description: shareDescription,
    images: [{ url: shareImage, width: 1200, height: 630, type: 'image/png', alt: 'REPBOUND hero resting by a fire in the moonlit camp' }],
  },
  twitter: { card: 'summary_large_image', title: shareTitle, description: shareDescription, images: [shareImage] },
  icons: { apple: [{ url: 'https://repbound.vercel.app/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }], icon: '/icons/icon-192.png' },
  title: 'REPBOUND',
  description: 'Every rep shapes your legend. A fantasy RPG where real workouts forge a living hero.',
  applicationName: 'REPBOUND',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'REPBOUND', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#16110e',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
