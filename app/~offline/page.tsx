export const metadata = { title: 'REPBOUND (offline)' };

export default function OfflinePage() {
  return (
    <main style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>You are offline</h1>
      <p>This page is not saved on your device yet. Your hero and workouts are safe; they live on this device.</p>
      <p>
        {/* A full navigation on purpose: the precached shell is served by the service worker. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/">Return to the game</a>
      </p>
    </main>
  );
}
