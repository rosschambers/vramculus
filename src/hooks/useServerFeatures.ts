"use client";

import { useEffect, useState } from "react";

export type ServerFeatures = {
  hfImport: boolean;
  hfSearch: boolean;
  tokenEstimate: boolean;
  llamaBridge: boolean;
};

const ALL_OFF: ServerFeatures = {
  hfImport: false,
  hfSearch: false,
  tokenEstimate: false,
  llamaBridge: false,
};

/**
 * Probe the backend once. Defaults to all-off so the calculator works offline;
 * never blocks render. Server-only controls read these flags to enable/disable.
 */
export function useServerFeatures(): ServerFeatures {
  const [features, setFeatures] = useState<ServerFeatures>(ALL_OFF);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.features) setFeatures(data.features as ServerFeatures);
      })
      .catch(() => {
        // backend down — stay all-off, calculator still works
      });
    return () => {
      active = false;
    };
  }, []);

  return features;
}
