export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-lg font-semibold text-text">vramculus</h1>
      <p className="mt-2 text-sm text-dim">
        Will your local-LLM setup actually fit in memory? The calculator is
        being rebuilt here. See{" "}
        <code className="font-mono text-accent">prototype/index.html</code> for
        the current working tool.
      </p>
    </main>
  );
}
