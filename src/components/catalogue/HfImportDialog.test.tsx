import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { HfImportDialog } from "./HfImportDialog";
import { useCatalogue } from "@/hooks/useCatalogue";
import { useServerFeatures } from "@/hooks/useServerFeatures";
import { builtinCatalogue } from "@/lib/core";

vi.mock("@/hooks/useServerFeatures", () => ({
  useServerFeatures: vi.fn(),
}));

const importedEntry = {
  id: "imported-model",
  displayName: "Imported Model",
  quants: { Q4_K_M: 100 },
  mmproj: 0,
  vision: false,
  arch: "dense",
  kvRate: 0.025,
  base: 2000,
  params: 0,
  activeParams: 0,
  source: "hf",
};

beforeEach(() => {
  useCatalogue.setState({ catalogue: builtinCatalogue });
  vi.mocked(useServerFeatures).mockReturnValue({
    hfImport: true,
    hfSearch: true,
    tokenEstimate: true,
    llamaBridge: false,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HfImportDialog", () => {
  it("imports a repo and adds it to the catalogue", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ entry: importedEntry }) }) as unknown as Response),
    );
    render(<HfImportDialog />);
    fireEvent.change(screen.getByLabelText("Hugging Face repo"), {
      target: { value: "owner/imported-GGUF" },
    });
    fireEvent.click(screen.getByText("Import from HF"));

    await waitFor(() =>
      expect(useCatalogue.getState().catalogue.some((m) => m.id === "imported-model")).toBe(true),
    );
    expect(screen.getByText(/Imported Imported Model/)).toBeInTheDocument();
  });

  it("shows an error and does not crash on a 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, json: async () => ({ error: "Repo not found." }) }) as unknown as Response),
    );
    render(<HfImportDialog />);
    fireEvent.change(screen.getByLabelText("Hugging Face repo"), {
      target: { value: "owner/missing" },
    });
    fireEvent.click(screen.getByText("Import from HF"));

    await waitFor(() => expect(screen.getByText("Repo not found.")).toBeInTheDocument());
    expect(useCatalogue.getState().catalogue).toEqual(builtinCatalogue);
  });

  it("disables the control when the backend is unavailable", () => {
    vi.mocked(useServerFeatures).mockReturnValue({
      hfImport: false,
      hfSearch: false,
      tokenEstimate: false,
      llamaBridge: false,
    });
    render(<HfImportDialog />);
    expect(screen.getByText("Import from HF")).toBeDisabled();
    expect(screen.getByLabelText("Hugging Face repo")).toBeDisabled();
  });
});
