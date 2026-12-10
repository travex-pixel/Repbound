export default function NotFound() {
  return (
    <main className="mx-auto grid max-w-md gap-4 px-6 py-12">
      <h1 className="font-display text-2xl font-bold">Page not found</h1>
      <p className="text-lg leading-snug">This link doesn’t lead to a page in REPBOUND.</p>
      {/* A document navigation also works if the cached game goes offline. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-2 inline-flex min-h-12 items-center justify-center rounded-lg bg-ember px-5 font-bold text-ink active:bg-ember-deep">
        Return to the game
      </a>
    </main>
  );
}
