import type { Metadata, Viewport } from 'next';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/pixelify-sans/500.css';
import './globals.css';
import SwRegister from './SwRegister';

export const metadata: Metadata = {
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
