"use client";

/* Turn off mentoring (PRD §12), asked first: it declines every waiting request with the kind
   default note. The same dialog serves Settings and the Mentors page. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { mentorService } from "@/features/mentors";

export function useTurnOffMentoring() {
  const [open, setOpen] = useState(false);
  const ui = (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="Turn off mentoring?"
      description="Your mentor badge comes off your profile, and anyone waiting for a reply is declined kindly. Current conversations stay in Messages."
    >
      <div className="flex gap-2">
        <Button
          variant="danger"
          onClick={async () => {
            setOpen(false);
            const r = await mentorService.turnOff();
            if (r.ok) toast("Mentoring turned off. Waiting requests were declined kindly.");
          }}
        >
          Turn off mentoring
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </Dialog>
  );
  return { ask: () => setOpen(true), ui };
}
