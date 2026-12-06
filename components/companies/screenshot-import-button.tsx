"use client";

import { useState } from "react";
import { ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScreenshotImportDialog } from "@/components/companies/screenshot-import-dialog";

export function ScreenshotImportButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <ImageUp className="size-4" aria-hidden /> From screenshot
      </Button>
      <ScreenshotImportDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
