export const metadata = { title: 'REPBOUND (offline)' };

export default function OfflinePage() {
  return (
    <main className="mx-auto grid max-w-md gap-4 px-6 py-12">
      <h1 className="font-display text-2xl font-bold">You are offline</h1>
      <p className="text-lg leading-snug">This page isn’t saved for offline use. Your hero and workouts are saved on this device.</p>
      {/* Use a full navigation so the service worker serves the precached game. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-2 inline-flex min-h-12 items-center justify-center rounded-lg bg-ember px-5 font-bold text-ink active:bg-ember-deep">
        Return to the game
      </a>
    </main>
  );
}
