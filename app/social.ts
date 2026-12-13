import type { Metadata } from 'next';
const shareTitle = 'REPBOUND — Your training. Your character. Your world.';
const shareDescription = 'Build a living pixel athlete through real workouts. See your training become your story.';
const shareImage = '/og-image.png';

export const site: Metadata = {
  metadataBase: new URL('https://repbound.vercel.app'),
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'REPBOUND',
    locale: 'en_AU',
    title: shareTitle,
    description: shareDescription,
    images: [
      {
        url: shareImage,
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'Two REPBOUND athletes on a lakeside jetty at sunrise',
      },
    ],
  },
  twitter: { card: 'summary_large_image', title: shareTitle, description: shareDescription, images: [shareImage] },
  icons: {
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    icon: '/icons/icon-192.png',
  },
  title: 'REPBOUND',
  description: shareDescription,
  applicationName: 'REPBOUND',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'REPBOUND', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};
