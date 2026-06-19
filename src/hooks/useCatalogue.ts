import { create } from "zustand";
import { builtinCatalogue } from "@/lib/core";
import type { Catalogue, ModelEntry } from "@/lib/core";

type CatalogueStore = {
  catalogue: Catalogue;
  /** Merge an entry by id (last-wins), e.g. a Hugging Face import. */
  addEntry: (entry: ModelEntry) => void;
};

export const useCatalogue = create<CatalogueStore>((set) => ({
  catalogue: builtinCatalogue,
  addEntry: (entry) =>
    set((s) => ({
      catalogue: [...s.catalogue.filter((m) => m.id !== entry.id), entry],
    })),
}));
