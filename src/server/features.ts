export type ServerFeatures = {
  hfImport: boolean;
  tokenEstimate: boolean;
  llamaBridge: boolean;
};

/**
 * Which optional server features are available. All false in the foundation;
 * each flips true when its own plan lands (HF import, token estimate, llama bridge).
 */
export function serverFeatures(): ServerFeatures {
  return {
    hfImport: false,
    tokenEstimate: false,
    llamaBridge: false,
  };
}
