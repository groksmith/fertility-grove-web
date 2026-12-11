"use client";

/* Mentor setup (PRD §12). Opens at Blossom Tree or with a Founding mentor
   badge; no application. Bio, what I can help with, how many at once, and the
   mentor guidelines. */

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Spot } from "@/components/art/Scenes";
import { TreeArt } from "@/components/art/Tree";
import { FormField, PageHeader, useUnsavedGuard } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Choices } from "@/components/ui/choices";
import { Field } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { DIAGNOSES, JOURNEY_STAGES, PATHS } from "@/config/options";
import { type MentorSetupInput, mentorService, mentorSetupSchema } from "@/features/mentors";
import { codeOf, isOption, OPTION, optionLabels } from "@/lib/api/options";
import { useStore } from "@/lib/mock-server";
import { canMentor, towardNext } from "@/lib/rules/sunlight";

/** "I can help with" (PRD §12): diagnoses, stages and paths, as the admins list them. No
    treatments: the API takes only these three. */
function helpOptions(): string[] {
  return Array.from(
    new Set<string>([
      ...optionLabels("diagnosis", DIAGNOSES).filter(
        (d) => !isOption(d, OPTION.other) && codeOf(d) !== "not_diagnosed_yet",
      ),
      ...optionLabels("journeyStage", JOURNEY_STAGES),
      ...optionLabels("pathToParenthood", PATHS),
    ]),
  );
}

export default function MentorSetupPage() {
  const me = useStore((s) => s.me);
  // Errors show on save, stay until the next save, and never move focus.
  const form = useForm({
    resolver: zodResolver(mentorSetupSchema),
    defaultValues: {
      bio: me.mentoring.bio,
      helpsWith: me.mentoring.helpsWith,
      capacity: me.mentoring.capacity || 3,
      agreed: me.mentoring.on,
    },
    reValidateMode: "onSubmit",
    shouldFocusError: false,
  });
  const [bio, helps, capacity, agreed] = useWatch({
    control: form.control,
    name: ["bio", "helpsWith", "capacity", "agreed"],
  });
  // The API decides (a removed badge can't be turned back on); the demo works it out.
  const eligible = me.mentoring.canMentor ?? canMentor(me.level, me.founding);
  const HELP_OPTIONS = helpOptions();
  const m = me.mentoring;
  const dirty =
    eligible &&
    (bio !== m.bio ||
      capacity !== (m.capacity || 3) ||
      agreed !== m.on ||
      helps.length !== m.helpsWith.length ||
      helps.some((h) => !m.helpsWith.includes(h)));
  const save = async (values: MentorSetupInput) => {
    const r = await mentorService.setup(values);
    if (r.ok)
      toast(
        m.on ? "Mentor profile saved." : "Mentoring is on. Your badge now shows on your profile.",
      );
    // The API's field refusals (a bio with crisis words, say) go under their fields.
    else
      for (const [name, message] of Object.entries(r.errs))
        if (name in values) form.setError(name as keyof MentorSetupInput, { message });
    return r.ok;
  };
  /** The guard's Save: the same rules first, then the save itself. */
  const commit = () => {
    const r = mentorSetupSchema.safeParse(form.getValues());
    form.clearErrors();
    if (!r.success) {
      for (const issue of r.error.issues) {
        const field = issue.path[0] as keyof MentorSetupInput;
        if (!form.getFieldState(field).error) form.setError(field, { message: issue.message });
      }
      return false;
    }
    return save(r.data);
  };
  const guard = useUnsavedGuard({ dirty, onSave: commit });

  // Grown enough, yet not allowed: the API's reason (a removed badge, say).
  if (!eligible && me.mentoring.unavailableReason && (me.founding || canMentor(me.level, false))) {
    return (
      <>
        <Link
          href="/mentors"
          className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft size={16} /> Mentors
        </Link>
        <Panel className="mx-auto flex max-w-xl flex-col items-center p-8 text-center">
          <Spot kind="shelter" size={140} />
          <h1 className="serif mt-4 text-[32px] leading-tight">Mentoring isn&apos;t available</h1>
          <p className="mt-2 text-[15px] text-ink-soft">{me.mentoring.unavailableReason}</p>
        </Panel>
      </>
    );
  }

  if (!eligible) {
    // Toward Blossom Tree: the API's progress when that's the next level, else the PRD's 750.
    const next = towardNext(me.level, me.sunlight, me.nextLevel);
    const pct = Math.round(
      Math.min(
        1,
        next?.level === "Blossom Tree"
          ? me.level === "Tree"
            ? next.progress
            : me.sunlight / next.at
          : me.sunlight / 750,
      ) * 100,
    );
    return (
      <>
        <Link
          href="/mentors"
          className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft size={16} /> Mentors
        </Link>
        <Panel className="mx-auto flex max-w-xl flex-col items-center p-8 text-center">
          <TreeArt level="Blossom Tree" size={160} />
          <h1 className="serif mt-4 text-[36px] leading-tight">Mentoring opens at Blossom Tree</h1>
          <p className="tabular mt-2 text-[15px] text-ink-soft">
            Reach 750 Sunlight and the mentoring switch turns on. You have{" "}
            {me.sunlight.toLocaleString()}.
          </p>
          <div
            className="mt-5 h-2 w-full max-w-sm overflow-hidden rounded-full bg-raised"
            role="progressbar"
            aria-valuenow={Math.min(100, pct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progress to Blossom Tree"
          >
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
          <p className="mt-3 text-[13px] text-muted">
            Sunlight comes from members finding your posts and comments helpful.
          </p>
        </Panel>
      </>
    );
  }

  // "Fill from my profile": the API's lists and its say on whether there's anything to fill;
  // the demo reads the member's own answers.
  const profileHelps = (
    me.mentoring.profileHelps ?? [...me.diagnoses, ...me.stages, ...me.paths]
  ).filter((x) => HELP_OPTIONS.includes(x));
  const canFill = (me.mentoring.canFillFromProfile ?? me.healthConsent) && profileHelps.length > 0;

  return (
    <>
      <Link
        href="/mentors"
        className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} /> Mentors
      </Link>
      <PageHeader
        title={me.mentoring.on ? "Your mentor profile" : "Become a mentor"}
        lede="Newer members on your path will see this. Mentoring is free, and you choose how many people you help at once."
        art={<Spot kind="shelter" size={88} className="hidden sm:block" />}
      />
      <Panel className="max-w-3xl p-6 sm:p-8">
        <form
          className="space-y-7"
          onSubmit={form.handleSubmit(async (values) => {
            if (await save(values)) guard.leaveTo("/mentors");
          })}
        >
          <FormField
            form={form}
            name="bio"
            label="Mentor bio"
            counterMax={500}
            hint="What you went through, and what you can help with."
            kind="textarea"
            max={500}
            hardStop
            rows={5}
          />
          <div>
            <Controller
              control={form.control}
              name="helpsWith"
              render={({ field, fieldState }) => (
                <Choices
                  legend="I can help with"
                  options={HELP_OPTIONS}
                  value={field.value}
                  onChange={field.onChange}
                  multi
                  error={fieldState.error?.message}
                  columns={3}
                />
              )}
            />
            {canFill && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() =>
                    form.setValue("helpsWith", Array.from(new Set([...helps, ...profileHelps])))
                  }
                  className="inline-flex min-h-11 items-center text-[14px] font-semibold text-accent hover:underline md:min-h-0"
                >
                  Fill from my profile
                </button>
                {/* PRD §12: what's filled in here is shown to members on the mentor profile. */}
                <p className="mt-1 text-[13px] text-muted">
                  Members will see this list on your mentor profile.
                </p>
              </div>
            )}
          </div>
          <Controller
            control={form.control}
            name="capacity"
            render={({ field }) => (
              <Field
                label="How many people I can mentor at once"
                hint="Waiting requests count toward this."
              >
                <Select
                  ref={field.ref}
                  name={field.name}
                  value={field.value}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  onBlur={field.onBlur}
                  className="sm:max-w-40"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          />
          <div className="rounded-[14px] bg-raised p-4">
            <p className="text-[15px] font-semibold">Mentor guidelines</p>
            <ul className="mt-2 space-y-1 text-[14px] leading-relaxed text-ink-soft">
              <li>Share your experience, never medical advice.</li>
              <li>No selling or promoting products or services.</li>
              <li>If someone may be in danger, share crisis resources and report it.</li>
              <li>Keep what you hear private.</li>
            </ul>
            <div className="mt-4">
              <Controller
                control={form.control}
                name="agreed"
                render={({ field, fieldState }) => (
                  <Checkbox
                    checked={field.value}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                  >
                    I agree to the mentor guidelines
                  </Checkbox>
                )}
              />
            </div>
          </div>
          <Button type="submit">{me.mentoring.on ? "Save changes" : "Start mentoring"}</Button>
        </form>
        {guard.ui}
      </Panel>
    </>
  );
}
