// Static first paint, identical on server and client (no hydration differences).
export function BootScreen({ message = 'Kindling the hearth…' }: { message?: string }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 bg-ink px-6 text-center">
      <h1 className="font-display text-3xl tracking-[0.2em] text-gold">REPBOUND</h1>
      <p className="text-parchment-dim" role="status" aria-live="polite">{message}</p>
    </main>
  );
}
