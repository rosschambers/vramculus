"use client";

import { useEffect, useState } from "react";
import { useCatalogue } from "@/hooks/useCatalogue";
import { useServerFeatures } from "@/hooks/useServerFeatures";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { importRepo, searchModels } from "@/lib/client/hf";
import type { HfSearchResult, HfSearchSort } from "@/lib/core";
import { Button } from "@/components/ui/button";

const numberFormat = new Intl.NumberFormat();

export function HfSearchDialog() {
  const addEntry = useCatalogue((s) => s.addEntry);
  const { hfSearch } = useServerFeatures();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<HfSearchSort>("downloads");
  const [ggufOnly, setGgufOnly] = useState(true);
  const [results, setResults] = useState<HfSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rowStatus, setRowStatus] = useState<Record<string, string>>({});
  const debouncedQuery = useDebouncedValue(query.trim(), 300);

  useEffect(() => {
    if (!hfSearch || debouncedQuery.length === 0) {
      setResults([]);
      setError("");
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    searchModels(debouncedQuery, { sort, ggufOnly }).then((response) => {
      if (!active) return;
      setLoading(false);
      if (response.ok) setResults(response.results);
      else setError(response.error);
    });
    return () => {
      active = false;
    };
  }, [hfSearch, debouncedQuery, sort, ggufOnly]);

  async function importResult(result: HfSearchResult) {
    setRowStatus((s) => ({ ...s, [result.id]: "Importing…" }));
    const outcome = await importRepo(result.id);
    if (outcome.ok) {
      addEntry(outcome.entry);
      setRowStatus((s) => ({ ...s, [result.id]: "Imported" }));
    } else {
      setRowStatus((s) => ({ ...s, [result.id]: outcome.error }));
    }
  }

  const inputClass =
    "rounded-md border border-input bg-panel-2 px-2 py-1.5 font-mono text-[12px] focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50";

  return (
    <div>
      <div className="flex gap-1.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search models, e.g. gemma"
          aria-label="Search Hugging Face"
          disabled={!hfSearch}
          title={hfSearch ? undefined : "Available when the backend is running"}
          className={`flex-1 ${inputClass}`}
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as HfSearchSort)}
          disabled={!hfSearch}
          aria-label="Sort results"
          className={inputClass}
        >
          <option value="downloads">Downloads</option>
          <option value="likes">Likes</option>
          <option value="lastModified">Recently updated</option>
        </select>
      </div>

      <label className="mt-2 flex items-center gap-1.5 text-[11.5px] text-dim">
        <input
          type="checkbox"
          checked={ggufOnly}
          onChange={(e) => setGgufOnly(e.target.checked)}
          disabled={!hfSearch}
        />
        GGUF only
      </label>

      {loading ? <p className="mt-2 text-[11.5px] text-dim">Searching…</p> : null}
      {error ? <p className="mt-2 text-[11.5px] text-bad">{error}</p> : null}
      {!loading && !error && debouncedQuery && results.length === 0 ? (
        <p className="mt-2 text-[11.5px] text-dim">No models found.</p>
      ) : null}

      {results.length > 0 ? (
        <ul className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto">
          {results.map((result) => (
            <li
              key={result.id}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-panel-2 px-2 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-[11.5px]">{result.id}</p>
                <p className="text-[10.5px] text-dim">
                  {numberFormat.format(result.downloads)} downloads · {numberFormat.format(result.likes)} likes
                  {result.pipelineTag ? ` · ${result.pipelineTag}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {rowStatus[result.id] ? (
                  <span className="text-[10.5px] text-dim">{rowStatus[result.id]}</span>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => importResult(result)}
                  disabled={!hfSearch}
                >
                  Import
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
