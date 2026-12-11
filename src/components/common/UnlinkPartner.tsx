"use client";

/* Unlink from your partner (PRD §7: "Either person can unlink at any time from settings"), asked
   first. The same dialog serves the family space and Settings → Partner. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { partnerService } from "@/features/partner";

export function useUnlinkPartner(firstName: string) {
  const [open, setOpen] = useState(false);
  const ui = (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title={`Unlink from ${firstName}?`}
      description={`Sharing ends at once. You each keep your own items, and family notes are copied into a read-only Past family notes area. ${firstName} will be told.`}
    >
      <div className="flex gap-2">
        <Button
          variant="danger"
          onClick={async () => {
            setOpen(false);
            const r = await partnerService.unlink();
            if (r?.ok !== false) toast("Unlinked");
          }}
        >
          Unlink
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </Dialog>
  );
  return { ask: () => setOpen(true), ui };
}
