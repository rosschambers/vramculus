import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { HfSearchDialog } from "./HfSearchDialog";
import { useCatalogue } from "@/hooks/useCatalogue";
import { useServerFeatures } from "@/hooks/useServerFeatures";
import { builtinCatalogue } from "@/lib/core";
import * as client from "@/lib/client/hf";

vi.mock("@/hooks/useServerFeatures", () => ({ useServerFeatures: vi.fn() }));

const searchResult = {
  id: "unsloth/gemma-4-E4B-it-GGUF",
  owner: "unsloth",
  name: "gemma-4-E4B-it-GGUF",
  downloads: 917225,
  likes: 510,
  gguf: true,
  pipelineTag: "image-text-to-text",
  lastModified: "2026-06-09T14:52:17.000Z",
  gated: false,
};
const importedEntry = {
  id: "gemma-4-e4b-it-gguf",
  displayName: "gemma-4-E4B-it-GGUF",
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
afterEach(() => vi.restoreAllMocks());

describe("HfSearchDialog", () => {
  it("searches and imports a chosen result via the existing import flow", async () => {
    vi.spyOn(client, "searchModels").mockResolvedValue({ ok: true, results: [searchResult] });
    vi.spyOn(client, "importRepo").mockResolvedValue({ ok: true, entry: importedEntry as never });

    render(<HfSearchDialog />);
    fireEvent.change(screen.getByLabelText("Search Hugging Face"), { target: { value: "gemma" } });

    await waitFor(() => expect(screen.getByText("unsloth/gemma-4-E4B-it-GGUF")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /import/i }));

    await waitFor(() =>
      expect(useCatalogue.getState().catalogue.some((m) => m.id === "gemma-4-e4b-it-gguf")).toBe(true),
    );
    expect(client.importRepo).toHaveBeenCalledWith("unsloth/gemma-4-E4B-it-GGUF");
  });

  it("shows an empty state when there are no results", async () => {
    vi.spyOn(client, "searchModels").mockResolvedValue({ ok: true, results: [] });
    render(<HfSearchDialog />);
    fireEvent.change(screen.getByLabelText("Search Hugging Face"), { target: { value: "zzzz" } });
    await waitFor(() => expect(screen.getByText(/no models/i)).toBeInTheDocument());
  });

  it("shows an error without touching the calculator", async () => {
    vi.spyOn(client, "searchModels").mockResolvedValue({ ok: false, error: "Rate limited by Hugging Face." });
    render(<HfSearchDialog />);
    fireEvent.change(screen.getByLabelText("Search Hugging Face"), { target: { value: "gemma" } });
    await waitFor(() => expect(screen.getByText("Rate limited by Hugging Face.")).toBeInTheDocument());
    expect(useCatalogue.getState().catalogue).toEqual(builtinCatalogue);
  });

  it("disables the search when the backend is unavailable", () => {
    vi.mocked(useServerFeatures).mockReturnValue({
      hfImport: false,
      hfSearch: false,
      tokenEstimate: false,
      llamaBridge: false,
    });
    render(<HfSearchDialog />);
    expect(screen.getByLabelText("Search Hugging Face")).toBeDisabled();
  });
});
