"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * PrintButton — triggers the browser print dialog for the print-first
 * resume page (v2 §7.8). The PDF download action stays disabled until the
 * owner uploads the active resume PDF (PH-02) — never a fake PDF.
 */
export function PrintButton() {
  return (
    <Button variant="outline" onClick={() => window.print()} className="h-11 px-5">
      <Printer className="size-4" aria-hidden="true" />
      Print this page
    </Button>
  );
}
