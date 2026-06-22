export type ServerFeatures = {
  hfImport: boolean;
  hfSearch: boolean;
  tokenEstimate: boolean;
  llamaBridge: boolean;
};

/**
 * Which optional server features are available. Each flips true when its plan
 * lands (HF import, HF search, token estimate, llama bridge).
 */
export function serverFeatures(): ServerFeatures {
  return {
    hfImport: true,
    hfSearch: true,
    tokenEstimate: true,
    llamaBridge: false,
  };
}
