"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { HfSearchDialog } from "./HfSearchDialog";
import { HfImportDialog } from "./HfImportDialog";

export function ModelBrowserDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Browse models
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add models from Hugging Face</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <HfSearchDialog />
          <div className="border-t border-border pt-3">
            <p className="mb-1.5 text-[11px] uppercase tracking-wide text-dim">Or paste a repo</p>
            <HfImportDialog />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
