import { bytesToMiB, isMmproj, parseQuantLabel } from "./hf-parse";
import type { Arch, ModelEntry } from "./types";

export type HfTreeFile = {
  type: string;
  size: number;
  path: string;
  lfs?: { size: number };
};

/** Subset of Hugging Face config.json we read for architecture hints. */
export type HfConfig = {
  model_type?: string;
  architectures?: string[];
  num_experts?: number;
  num_local_experts?: number;
};

// Per-arch default KV coefficient (MiB/token at f16), used when importing.
// Documented estimates; mirror docs/ARCHITECTURE.md KV model.
const KV_RATE_BY_ARCH: Record<Arch, number> = {
  dense: 0.025,
  swa: 0.0184,
  moe: 0.03,
  linear: 0.012,
};

const DEFAULT_BASE_MIB = 2000;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function fileSize(file: HfTreeFile): number {
  return file.lfs?.size ?? file.size;
}

function deriveArch(config?: HfConfig): { arch: Arch; inferred: boolean } {
  if (!config) return { arch: "dense", inferred: true };
  if (config.num_experts || config.num_local_experts) return { arch: "moe", inferred: false };
  const hint = `${config.model_type ?? ""} ${(config.architectures ?? []).join(" ")}`.toLowerCase();
  if (hint.includes("gemma")) return { arch: "swa", inferred: false };
  return { arch: "dense", inferred: false };
}

function pickMmproj(tree: HfTreeFile[]): HfTreeFile | undefined {
  const projectors = tree.filter((f) => isMmproj(f.path));
  return projectors.find((f) => /f16/i.test(f.path)) ?? projectors[0];
}

/** Map a Hugging Face GGUF repo tree (+ optional config) into a ModelEntry. */
export function mapTreeToEntry(
  repo: string,
  tree: HfTreeFile[],
  config?: HfConfig,
): ModelEntry {
  const name = repo.split("/").pop() ?? repo;

  const quants: Record<string, number> = {};
  for (const file of tree) {
    const label = parseQuantLabel(file.path);
    if (label) quants[label] = bytesToMiB(fileSize(file));
  }

  const mmprojFile = pickMmproj(tree);
  const mmproj = mmprojFile ? bytesToMiB(fileSize(mmprojFile)) : 0;

  const { arch, inferred } = deriveArch(config);

  const entry: ModelEntry = {
    id: slugify(name),
    displayName: name,
    quants,
    mmproj,
    vision: Boolean(mmprojFile),
    arch,
    kvRate: KV_RATE_BY_ARCH[arch],
    base: DEFAULT_BASE_MIB,
    params: 0,
    activeParams: 0,
    source: "hf",
  };
  if (inferred) entry.archInferred = true;
  return entry;
}
