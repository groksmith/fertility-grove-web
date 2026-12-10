"use client";

/* Download my data and Delete my account (PRD §4), shared by Settings and the suspension screen
   (PRD §19: a suspended member can still download their data or delete their account). */

import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useCredits } from "@/features/credits";
import { settingsService } from "@/features/settings";
import type { State } from "@/lib/mock-server";

/** Request the data file, see that it's being prepared, or download it with the password. */
export function DataExport({ s }: { s: State }) {
  // GET /profile/me/data-exports/latest on opening; the file needs the password again.
  const query = useQuery({
    queryKey: ["profile", "data-export"],
    queryFn: () => settingsService.exportStatus(),
    // Only for a real session; the demo personas have no account to export.
    enabled: s.session === "ready",
  });
  const [ask, setAsk] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const status = s.session === "ready" && query.isPending ? null : s.dataExport;
  return (
    <>
      {status === null && <Skeleton className="h-11 w-44 rounded-full" />}
      {status === "none" && (
        <Button variant="secondary" onClick={() => settingsService.requestExport()}>
          <Download size={16} /> Request my data
        </Button>
      )}
      {status === "preparing" && (
        <p className="text-[15px]" aria-live="polite">
          <strong>Preparing your file.</strong>{" "}
          <span className="text-ink-soft">We&apos;ll email you when it&apos;s ready.</span>
        </p>
      )}
      {status === "ready" && (
        <div aria-live="polite">
          <p className="text-[15px]">
            <strong>Your file is ready.</strong>{" "}
            <span className="text-ink-soft">Available for 7 days.</span>
          </p>
          <Button className="mt-3" variant="secondary" onClick={() => setAsk(true)}>
            <Download size={16} /> Download
          </Button>
        </div>
      )}
      <Dialog
        open={ask}
        onClose={() => {
          setAsk(false);
          setPassword("");
          setError(undefined);
        }}
        title="Enter your password"
        description="For your safety, we ask for your password before handing over your data."
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!password) return setError("Enter your current password.");
            setBusy(true);
            const r = await settingsService.downloadExport(password);
            setBusy(false);
            if (!r.ok) return setError(r.error);
            setAsk(false);
            setPassword("");
            setError(undefined);
          }}
        >
          <Field label="Current password" error={error}>
            <PasswordInput
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Button type="submit" disabled={busy}>
            <Download size={16} /> Download
          </Button>
        </form>
      </Dialog>
    </>
  );
}

/** Delete my account, with the pop-up's two choices: keep or delete posts and comments, and the
    purchased-credits warning that must be acknowledged (PRD §4). */
export function DeleteAccount({
  s,
  variant = "danger",
}: {
  s: State;
  /** The opening button: Settings' red one, or the suspension screen's quieter one. */
  variant?: "danger" | "ghost";
}) {
  // The pop-up warns about purchased credits (PRD §4): the real balance, from GET /credits.
  useCredits();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [posts, setPosts] = useState(true);
  const [understand, setUnderstand] = useState(false);
  const purchased = s.credits.purchased;
  return (
    <>
      <Button
        variant={variant}
        className={variant === "ghost" ? "text-danger" : undefined}
        onClick={() => setOpen(true)}
      >
        Delete my account
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete your account?">
        <div className="space-y-4 text-[15px] leading-relaxed text-ink-soft">
          <p>
            Your profile, posts, comments and anything shared with your partner are hidden right
            away. Sign in within 14 days to restore everything. After 14 days it&apos;s removed for
            good.
          </p>
          {purchased > 0 && (
            <div className="rounded-[14px] bg-danger-soft p-4">
              <p className="font-semibold text-danger">
                You have {purchased} purchased credits. They will be lost.
              </p>
              <div className="mt-3">
                <Checkbox checked={understand} onChange={setUnderstand}>
                  I understand
                </Checkbox>
              </div>
            </div>
          )}
          <Checkbox checked={posts} onChange={setPosts}>
            Also delete my posts and comments
          </Checkbox>
          <p className="text-[13px] text-muted">
            {posts
              ? "Replies from others stay under “This post was deleted”."
              : "Your posts stay, shown as “Deleted member”."}
          </p>
        </div>
        <div className="mt-6 flex gap-2">
          <Button
            variant="danger"
            disabled={purchased > 0 && !understand}
            onClick={async () => {
              const r = await settingsService.deleteAccount(posts);
              if (r.ok) router.push("/restore");
            }}
          >
            Delete my account
          </Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </>
  );
}
