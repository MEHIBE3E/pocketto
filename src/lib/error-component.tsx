export function AppErrorComponent({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "Neznámá chyba";
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-6 text-ink">
      <div className="max-w-md">
        <h1 className="font-display text-3xl">Kapsa se zastavila</h1>
        <p className="mt-3 text-sm text-muted">{message}</p>
      </div>
    </main>
  );
}
