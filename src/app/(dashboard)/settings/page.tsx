"use client";

/* Settings, laid out like a settings app: a grouped list of sections on the
   left, each row naming the section and its current state, and the chosen
   section open on the right as its own page. On a phone the list comes first
   and a section opens on its own with a way back. The section lives in the
   URL hash, so /settings#privacy opens Privacy. The prototype's own tools sit
   apart at the bottom, labelled so nobody mistakes them for the product. */

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Ban,
  Bell,
  ChevronRight,
  Compass,
  Download,
  FlaskConical,
  HeartHandshake,
  IdCard,
  Lock,
  type LucideIcon,
  ShieldCheck,
  Sparkles,
  Sprout,
  Trash2,
  Trees,
  UserRound,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Name } from "@/components/common/Person";
import { Avatar, FormField, PageHeader, useUnsavedGuard } from "@/components/shared";
import { Button, LinkButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Choices } from "@/components/ui/choices";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import {
  AGE_RANGES,
  COMMUNITIES,
  CONNECT_STYLES,
  CREDITS,
  DIAGNOSES,
  GENDERS,
  JOURNEY_STAGES,
  LOOKING_FOR,
  PATHS,
  TREATMENTS,
} from "@/config/options";
import { authService, person } from "@/features/auth";
import { creditSettings, creditTotal, useCredits } from "@/features/credits";
import { demoService } from "@/features/demo";
import { mentorService } from "@/features/mentors";
import { partnerService } from "@/features/partner";
import {
  type ChangePasswordInput,
  changeEmailSchema,
  changePasswordSchema,
  firstErrors,
  settingsService,
} from "@/features/settings";
import { socialService } from "@/features/social";
import { plural } from "@/lib/format";
import { type State, useStore } from "@/lib/mock-server";
import { requestLeave } from "@/lib/navigation-guard";
import { formatDate } from "@/lib/rules/credits";
import { checks, MSG } from "@/lib/rules/validation";
import type { MessagePolicy } from "@/types/domain";

/** One settings page: its title and what it's for, then its controls. */
function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="text-[24px] leading-tight font-semibold text-ink">
        {title}
      </h2>
      {description && (
        <div className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-ink-soft">
          {description}
        </div>
      )}
      <div className="mt-6 space-y-5 rounded-[20px] border border-line bg-panel p-5 sm:p-7">
        {children}
      </div>
    </section>
  );
}

function Account({ s }: { s: State }) {
  const router = useRouter();
  // Errors show on submit and stay until the next one; nothing takes focus.
  const emailForm = useForm({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { email: "", currentPassword: "" },
    reValidateMode: "onSubmit",
    shouldFocusError: false,
  });
  const pwForm = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current: "", next: "", confirm: "" },
    reValidateMode: "onSubmit",
    shouldFocusError: false,
  });
  const email = useWatch({ control: emailForm.control, name: "email" });
  const [current, next, confirm] = useWatch({
    control: pwForm.control,
    name: ["current", "next", "confirm"],
  });
  const emailSaved = (value: string, currentPassword: string) => {
    // PUT /auth/account: the email changes once the link sent to it is opened.
    void authService.changeEmail(value, currentPassword).then((r) => {
      if (!r.ok) {
        const field = r.errs?.currentPassword ? "currentPassword" : "email";
        emailForm.setError(field, { message: r.errs?.[field] ?? r.error });
        return;
      }
      toast(
        `We sent a confirmation link to ${value.trim().toLowerCase()}. Your email changes once you open it.`,
      );
      emailForm.reset({ email: "", currentPassword: "" });
    });
  };
  const pwSaved = () => {
    // TODO(api): no change-password endpoint yet (docs/backend-tasks.md B2); the form stays a prototype.
    pwForm.reset({ current: "", next: "", confirm: "" });
    toast("Password changed. You've been signed out on other devices.");
  };
  /* "Save and leave" in the unsaved-changes dialog needs an answer at once, so these validate
     synchronously against the same schemas. */
  const saveEmail = () => {
    const errs = firstErrors(changeEmailSchema, emailForm.getValues());
    emailForm.clearErrors();
    for (const [name, message] of Object.entries(errs))
      if (message) emailForm.setError(name as "email" | "currentPassword", { message });
    if (Object.keys(errs).length) return false;
    emailSaved(emailForm.getValues("email"), emailForm.getValues("currentPassword"));
    return true;
  };
  const savePw = () => {
    const errs = firstErrors(changePasswordSchema, pwForm.getValues());
    pwForm.clearErrors();
    for (const [name, message] of Object.entries(errs))
      pwForm.setError(name as keyof ChangePasswordInput, { message });
    if (Object.keys(errs).length) return false;
    pwSaved();
    return true;
  };
  const emailDirty = email.trim() !== "";
  const pwDirty = !!(current || next || confirm);
  const guard = useUnsavedGuard({
    dirty: emailDirty || pwDirty,
    onSave: () => (emailDirty ? saveEmail() : true) && (pwDirty ? savePw() : true),
  });
  return (
    <Section
      id="account"
      title="Account"
      description="Your sign-in details. Changing your email or password signs you out everywhere else."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[14px] text-muted">Email</p>
          <p className="text-[15px] font-semibold">{s.me.email}</p>
        </div>
        <LinkButton href="/dashboard?edit=1" variant="secondary" size="sm">
          Edit profile
        </LinkButton>
      </div>
      {/* The two fields side by side from `sm`, stacked on a phone; the button sits under them,
          as in the password form below, so an error under either field never shifts it. */}
      <form
        className="space-y-4"
        onSubmit={emailForm.handleSubmit(({ email, currentPassword }) =>
          emailSaved(email, currentPassword),
        )}
      >
        <div className="grid max-w-2xl grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <FormField
            form={emailForm}
            name="email"
            kind="email"
            label="New email"
            className="min-w-0"
            autoCapitalize="none"
            autoComplete="email"
          />
          <FormField
            form={emailForm}
            name="currentPassword"
            kind="password"
            label="Current password"
            className="min-w-0"
            autoComplete="current-password"
          />
        </div>
        <Button type="submit" variant="secondary">
          Change email
        </Button>
      </form>
      <form className="space-y-4 border-t border-line pt-5" onSubmit={pwForm.handleSubmit(pwSaved)}>
        <FormField
          form={pwForm}
          name="current"
          kind="password"
          label="Current password"
          className="max-w-md"
          autoComplete="current-password"
        />
        <FormField
          form={pwForm}
          name="next"
          kind="password"
          label="New password"
          hint="8 to 64 characters."
          className="max-w-md"
          autoComplete="new-password"
        />
        <FormField
          form={pwForm}
          name="confirm"
          kind="password"
          label="Confirm new password"
          className="max-w-md"
          autoComplete="new-password"
        />
        <Button type="submit" variant="secondary">
          Change password
        </Button>
      </form>
      <div className="flex flex-wrap gap-2 border-t border-line pt-5">
        <Button
          variant="secondary"
          onClick={async () => {
            const r = await authService.signOutEverywhere();
            if (!r.ok) return toast(r.error);
            // The API ends this session too: sign back in here.
            router.replace("/login");
          }}
        >
          Sign out of all devices
        </Button>
        <Button
          variant="ghost"
          onClick={async () => {
            await authService.signOut();
            router.replace("/login");
          }}
        >
          Sign out
        </Button>
      </div>
      {guard.ui}
    </Section>
  );
}

function Privacy({ s }: { s: State }) {
  const me = s.me;
  const up = settingsService.update;
  return (
    <Section
      id="privacy"
      title="Privacy and messaging"
      description="Who can reach you, and what others see on your profile. Age, ZIP code and gender are never shown."
    >
      <Field
        label="Who can message me"
        hint="People you follow can always message you. Everyone else sends a message request."
      >
        <Select
          value={me.messagePolicy}
          onChange={(e) => settingsService.setMessagePolicy(e.target.value as MessagePolicy)}
          className="sm:max-w-72"
        >
          <option value="anyone">Anyone</option>
          <option value="following">Members I follow</option>
          <option value="no-one">No one</option>
        </Select>
      </Field>
      <Toggle
        checked={me.suggestMe}
        onChange={(v) => up({ suggestMe: v })}
        label="Suggest me to members on my path"
        description="Turned off, you won't appear in People on your path or mentor matches."
      />
      <Toggle
        checked={me.shareJourney}
        onChange={(v) => up({ shareJourney: v })}
        disabled={!me.healthConsent}
        label="Show my diagnosis, stage and path on my profile"
        description={
          me.healthConsent ? "Off by default." : "Not shared: you withdrew health-data consent."
        }
      />
      <Toggle
        checked={me.showStories}
        onChange={(v) => up({ showStories: v })}
        label="Show success stories in my feed"
        description="Stories otherwise stay in their own space."
      />
      <Toggle
        checked={me.wantMentor}
        onChange={(v) => up({ wantMentor: v })}
        label="I'd like a mentor"
        description="Shows mentors matched to you under Mentors."
      />
      <Toggle
        checked={me.showPartner}
        onChange={(v) => up({ showPartner: v })}
        disabled={!s.partner.linked}
        label="Show my linked partner"
        description={
          s.partner.linked
            ? "A Partner badge shows only when you both turn this on."
            : "Available once you link with a partner."
        }
      />
    </Section>
  );
}

function Journey({ s }: { s: State }) {
  const me = s.me;
  const [stages, setStages] = useState<string[]>(me.stages);
  const [treat, setTreat] = useState<string[]>(me.treatments);
  const [dx, setDx] = useState<string[]>(me.diagnoses);
  const [paths, setPaths] = useState<string[]>(me.paths);
  const [nextDate, setNextDate] = useState(me.nextDate);
  const [other, setOther] = useState(me.otherDiagnosis);
  const [otherError, setOtherError] = useState<string>();
  const treating = stages.includes("Pursuing treatment");
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const dirty =
    me.healthConsent &&
    (!same(stages, me.stages) ||
      !same(treat, me.treatments) ||
      !same(dx, me.diagnoses) ||
      !same(paths, me.paths) ||
      (treating && nextDate !== me.nextDate) ||
      (dx.includes("Other") && other !== me.otherDiagnosis));
  const save = () => {
    if (!stages.length) {
      toast(MSG.selectOne);
      return false;
    }
    if (dx.includes("Other") && !other.trim()) {
      setOtherError(MSG.otherDiagnosis);
      return false;
    }
    setOtherError(undefined);
    void settingsService.update({
      stages,
      treatments: treating ? treat : [],
      nextDate: treating ? nextDate : "",
      diagnoses: dx,
      otherDiagnosis: dx.includes("Other") ? other.trim() : "",
      paths,
    });
    toast("Saved. Your matches will refresh.");
    return true;
  };
  const guard = useUnsavedGuard({ dirty, onSave: save });
  if (!me.healthConsent) {
    return (
      <Section
        id="journey"
        title="Your journey"
        description="Used to match you with people, groups and articles."
      >
        <p className="text-[15px]">
          <span className="font-semibold">Not shared.</span>{" "}
          <span className="text-ink-soft">
            You withdrew consent, so your stage, diagnosis and path were deleted.
          </span>
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            settingsService.giveConsent();
            toast("Thanks. You can add your journey again.");
          }}
        >
          Give consent again
        </Button>
      </Section>
    );
  }
  return (
    <Section
      id="journey"
      title="Your journey"
      description="Only you see these unless you choose to show them on your profile. Changing them refreshes your matches."
    >
      <Choices
        legend="Where are you in your journey?"
        options={JOURNEY_STAGES}
        value={stages}
        onChange={setStages}
        multi
        columns={2}
      />
      {treating && (
        <>
          <Choices
            legend="Which treatment"
            options={TREATMENTS}
            value={treat}
            onChange={setTreat}
            multi
            columns={3}
          />
          <Field
            label="Next treatment or cycle date"
            optional
            hint="Only you see this. It helps match people at the same point."
            className="max-w-xs"
          >
            <Input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
          </Field>
        </>
      )}
      <Choices
        legend="Diagnosis"
        options={DIAGNOSES}
        value={dx}
        onChange={setDx}
        multi
        columns={2}
      />
      {dx.includes("Other") && (
        <Field label="Other diagnosis" error={otherError} className="max-w-md">
          <Input value={other} maxLength={100} onChange={(e) => setOther(e.target.value)} />
        </Field>
      )}
      <Choices
        legend="Path to parenthood"
        options={PATHS}
        value={paths}
        onChange={setPaths}
        multi
        columns={2}
      />
      <Button onClick={save}>Save journey</Button>
      {guard.ui}
    </Section>
  );
}

/* About you (PRD §6): gender identity, age range and ZIP code. Gender and ZIP are required; none
   of the three is ever shown on the profile. Pronouns are edited with the profile. */
function AboutYou({ s }: { s: State }) {
  const me = s.me;
  const [gender, setGender] = useState(me.gender);
  const [genderSelf, setGenderSelf] = useState(me.genderSelf);
  const [ageRange, setAgeRange] = useState(me.ageRange);
  const [zip, setZip] = useState(me.zip);
  const [errs, setErrs] = useState<{ gender?: string; genderSelf?: string; zip?: string }>({});
  const self = gender === "Prefer to self-describe";
  const dirty =
    gender !== me.gender ||
    (self && genderSelf !== me.genderSelf) ||
    ageRange !== me.ageRange ||
    zip !== me.zip;
  const save = () => {
    const next = {
      gender: gender ? undefined : MSG.gender,
      genderSelf: self && !genderSelf.trim() ? MSG.genderSelf : undefined,
      zip: checks.zip(zip),
    };
    setErrs(next);
    if (next.gender || next.genderSelf || next.zip) return false;
    void settingsService.update({
      gender,
      genderSelf: self ? genderSelf.trim() : "",
      ageRange,
      zip: zip.trim(),
    });
    toast("Saved. Your matches will refresh.");
    return true;
  };
  const guard = useUnsavedGuard({ dirty, onSave: save });
  return (
    <Section
      id="about"
      title="About you"
      description="Used only to suggest your community and people near your stage of life. Never shown on your profile."
    >
      <Choices
        legend="Gender identity"
        options={GENDERS}
        value={gender ? [gender] : []}
        onChange={([g]) => setGender(g ?? "")}
        error={errs.gender}
        hint="Private. Never shown on your profile."
      />
      {self && (
        <Field label="How you describe your gender identity" error={errs.genderSelf}>
          <Input
            value={genderSelf}
            maxLength={50}
            onChange={(e) => setGenderSelf(e.target.value)}
          />
        </Field>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Age range" optional hint="Never shown.">
          <Select value={ageRange} onChange={(e) => setAgeRange(e.target.value)}>
            <option value="">Choose</option>
            {AGE_RANGES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </Select>
        </Field>
        <Field
          label="ZIP code"
          hint="Never shown. Helps us match you with people in your region."
          error={errs.zip}
        >
          <Input
            value={zip}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={10}
            onChange={(e) => setZip(e.target.value)}
          />
        </Field>
      </div>
      <Button onClick={save}>Save</Button>
      {guard.ui}
    </Section>
  );
}

/* Your community (PRD §5, §8): switch between the two at any time. */
function Community({ s }: { s: State }) {
  const names = {
    womens: COMMUNITIES.womens.name,
    partners: COMMUNITIES.partners.name,
  } as const;
  const current = s.me.community ? names[s.me.community] : "";
  const [pick, setPick] = useState<string>(current);
  const save = () => {
    const key = pick === names.partners ? "partners" : pick === names.womens ? "womens" : "";
    if (!key) {
      toast(MSG.community);
      return false;
    }
    void settingsService.update({ community: key });
    toast(`You're in the ${pick}.`);
    return true;
  };
  const guard = useUnsavedGuard({ dirty: pick !== current, onSave: save });
  return (
    <Section
      id="community"
      title="Your community"
      description="Content and tools are the same in both communities. Only the space differs, and you can join any group in either."
    >
      <Choices
        legend="Your community"
        options={[names.womens, names.partners]}
        value={pick ? [pick] : []}
        onChange={([c]) => setPick(c ?? "")}
        columns={1}
        hint={
          pick === names.partners
            ? COMMUNITIES.partners.blurb
            : pick
              ? COMMUNITIES.womens.blurb
              : undefined
        }
      />
      <Button onClick={save}>Save community</Button>
      {guard.ui}
    </Section>
  );
}

/* What you're looking for (PRD §5 screen 4): shapes which suggestions come first. */
function LookingFor({ s }: { s: State }) {
  const me = s.me;
  const [looking, setLooking] = useState<string[]>(me.lookingFor);
  const [style, setStyle] = useState<string>(me.connectStyle[0] ?? "");
  const [error, setError] = useState<string>();
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const dirty = !same(looking, me.lookingFor) || style !== (me.connectStyle[0] ?? "");
  const save = () => {
    if (!looking.length) {
      setError(MSG.lookingFor);
      return false;
    }
    setError(undefined);
    void settingsService.update({ lookingFor: looking, connectStyle: style ? [style] : [] });
    toast("Saved. Your suggestions will refresh.");
    return true;
  };
  const guard = useUnsavedGuard({ dirty, onSave: save });
  return (
    <Section
      id="looking"
      title="What you're looking for"
      description="Decides which suggestions you see first. Only you see these answers."
    >
      <Choices
        legend="I'm looking for"
        multi
        options={LOOKING_FOR}
        value={looking}
        onChange={setLooking}
        error={error}
      />
      <Choices
        legend="How I like to connect"
        options={CONNECT_STYLES}
        value={style ? [style] : []}
        onChange={([c]) => setStyle(c ?? "")}
        hint="Optional."
      />
      <Button onClick={save}>Save</Button>
      {guard.ui}
    </Section>
  );
}

function Consent({ s }: { s: State }) {
  const [open, setOpen] = useState(false);
  return (
    <Section
      id="consent"
      title="Health-data consent"
      description="How Fertility Grove uses your health answers to match you with people, groups and information."
    >
      <p className="text-[15px]">
        Status:{" "}
        <span className={`font-semibold ${s.me.healthConsent ? "text-green-ink" : "text-ink"}`}>
          {s.me.healthConsent ? "Given" : "Withdrawn"}
        </span>
      </p>
      <p className="text-[14px] text-muted">
        Read the{" "}
        <Link href="/privacy" className="underline">
          Consumer Health Data Privacy Policy
        </Link>
        .
      </p>
      {s.me.healthConsent ? (
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Withdraw consent
        </Button>
      ) : (
        <Button variant="secondary" onClick={() => settingsService.giveConsent()}>
          Give consent
        </Button>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Withdraw consent?"
        description="We'll delete your journey stage, treatment, next date, diagnosis and path. Your matches fall back to popular groups and starter articles, and the Grove Guide stops using your profile answers."
      >
        <div className="flex gap-2">
          <Button
            variant="danger"
            onClick={() => {
              settingsService.withdrawConsent();
              setOpen(false);
              toast("Consent withdrawn and health answers deleted");
            }}
          >
            Withdraw and delete
          </Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </Section>
  );
}

function Notifications({ s }: { s: State }) {
  const n = s.me.notify;
  const set = (patch: Partial<typeof n>) => settingsService.update({ notify: { ...n, ...patch } });
  return (
    <Section
      id="notifications"
      title="Notifications"
      description="In-app notifications always arrive. These control email. We will never send more than one activity email a day, around 8am."
    >
      <Toggle
        checked={n.comments}
        onChange={(v) => set({ comments: v })}
        label="Comments and replies on my posts"
      />
      <Toggle
        checked={n.messages}
        onChange={(v) => set({ messages: v })}
        label="New direct messages"
      />
      <Toggle
        checked={n.mentoring}
        onChange={(v) => set({ mentoring: v })}
        label="Mentoring updates"
      />
      <Toggle
        checked={n.partner}
        onChange={(v) => set({ partner: v })}
        label="Partner and family space updates"
      />
      <Toggle
        checked={n.includeFollows}
        onChange={(v) => set({ includeFollows: v })}
        label="Include follows, levels and matches in my daily update"
      />
      <Toggle
        checked={n.pauseAll}
        onChange={(v) => set({ pauseAll: v })}
        label="Pause all optional emails"
        description="Account and safety emails still arrive."
      />
    </Section>
  );
}

function Partner({ s }: { s: State }) {
  const p = s.partner;
  return (
    <Section
      id="partner"
      title="Partner"
      description="One partner at a time. Linking never shows either of you the other's handle or posts."
    >
      {p.linked ? (
        <p className="text-[15px]">
          You&apos;re linked with <strong>{p.firstName}</strong>.
        </p>
      ) : p.invite?.status === "pending" ? (
        <p className="text-[15px]">
          Invite pending for <strong>{p.invite.email}</strong>.
        </p>
      ) : (
        <p className="text-[15px] text-ink-soft">You haven&apos;t linked a partner.</p>
      )}
      <LinkButton href="/family" variant="secondary">
        {p.linked ? "Open family space" : "Invite or manage"}
      </LinkButton>
    </Section>
  );
}

function Mentoring({ s }: { s: State }) {
  const m = s.me.mentoring;
  return (
    <Section
      id="mentoring"
      title="Mentoring"
      description="Opens at Blossom Tree, or with a Founding mentor badge."
    >
      {m.on ? (
        <>
          <Toggle
            checked={m.paused}
            onChange={(v) => mentorService.setPaused(v)}
            label="Pause new requests"
          />
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/mentors/setup" variant="secondary">
              Edit mentor profile
            </LinkButton>
            <Button
              variant="ghost"
              onClick={() => {
                mentorService.turnOff();
                toast("Mentoring turned off");
              }}
            >
              Turn off mentoring
            </Button>
          </div>
        </>
      ) : (
        <LinkButton href="/mentors/setup" variant="secondary">
          Set up mentoring
        </LinkButton>
      )}
    </Section>
  );
}

function Credits({ s }: { s: State }) {
  useCredits();
  return (
    <Section
      id="credits"
      title="AI credits"
      description="Free credits are used first and refill monthly. Purchased credits never expire."
    >
      <p className="tabular text-[15px]">
        <strong className="text-[22px]">{creditTotal(s)}</strong> credits · {s.credits.free} free,{" "}
        {s.credits.purchased} purchased · refills on {formatDate(creditSettings(s).refill)}
      </p>
      <LinkButton href="/credits" variant="secondary">
        Balance and purchases
      </LinkButton>
    </Section>
  );
}

function Blocked({ s }: { s: State }) {
  return (
    <Section
      id="blocked"
      title="Blocked members"
      description="Blocked members can't message you, follow you, see your profile or your posts. They're never told."
    >
      {s.blocked.length === 0 ? (
        <p className="text-[15px] text-muted">You haven&apos;t blocked anyone.</p>
      ) : (
        <ul className="space-y-3">
          {s.blocked.map((id) => {
            const m = person(s, id);
            if (!m) return null;
            return (
              <li key={id} className="flex items-center gap-3">
                <Avatar member={m} size={36} />
                <span className="min-w-0 flex-1">
                  <Name member={m} link={false} badges={false} />
                </span>
                <Button size="sm" variant="secondary" onClick={() => socialService.unblock(id)}>
                  Unblock
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

function Data({ s }: { s: State }) {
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
    <Section
      id="data"
      title="Download my data"
      description="A JSON and HTML copy of everything you've shared. We email you when it's ready; the link works for 7 days after you sign in again."
    >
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
    </Section>
  );
}

function DeleteAccount({ s }: { s: State }) {
  // The pop-up warns about purchased credits (PRD §4): the real balance, from GET /credits.
  useCredits();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [posts, setPosts] = useState(true);
  const [understand, setUnderstand] = useState(false);
  const purchased = s.credits.purchased;
  return (
    <Section
      id="delete"
      title="Delete my account"
      description="You have 14 days to change your mind. After that, your data is removed and your handle is retired."
    >
      <Button variant="danger" onClick={() => setOpen(true)}>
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
    </Section>
  );
}

function PrototypeTools({ s }: { s: State }) {
  const router = useRouter();
  const waiting = s.mentorRequests.some((r) => r.menteeId === "me" && r.status === "waiting");
  const go = (kind: State["persona"]) => {
    demoService.persona(kind);
    router.push(kind === "new" ? "/" : kind === "partner" ? "/partner-invite/annie" : "/feed");
  };
  return (
    <section
      id="prototype"
      aria-labelledby="prototype-h"
      className="rounded-[20px] bg-raised p-5 sm:p-7"
    >
      <h2 id="prototype-h" className="text-[24px] leading-tight font-semibold text-ink">
        Prototype tools
      </h2>
      <p className="mt-1 max-w-[70ch] text-[14px] leading-relaxed text-ink-soft">
        Not part of the product. These simulate what a backend, email or another member would do, so
        every flow can be tried in this browser.
      </p>
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-2 rounded-[14px] bg-panel p-4">
          <p className="text-[14px] font-semibold">Start as</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => go("member")}>
              Annie, Tree level
            </Button>
            <Button size="sm" variant="secondary" onClick={() => go("mentor")}>
              Annie, Blossom Tree mentor
            </Button>
            <Button size="sm" variant="secondary" onClick={() => go("new")}>
              A new member
            </Button>
            <Button size="sm" variant="secondary" onClick={() => go("partner")}>
              An invited partner
            </Button>
          </div>
        </div>
        <div className="space-y-3 rounded-[14px] bg-panel p-4">
          <Toggle
            checked={s.me.status !== "unconfirmed"}
            onChange={(v) => demoService.setConfirmed(v)}
            label="Email confirmed"
          />
          <Toggle
            checked={s.signupsPaused}
            onChange={(v) => demoService.setPaused(v)}
            label="Sign-ups paused"
          />
          <Toggle
            checked={s.hasInvite}
            onChange={(v) => demoService.setInvite(v)}
            label="Visitor has a beta invite"
          />
          <Toggle
            checked={s.linkExpired}
            onChange={(v) => demoService.setLinkExpired(v)}
            label="Email links have expired"
          />
        </div>
        <div className="space-y-2 rounded-[14px] bg-panel p-4">
          <p className="text-[14px] font-semibold">
            Sunlight{" "}
            <span className="tabular font-normal text-muted">
              · {s.me.sunlight.toLocaleString()} now, {s.me.level}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => demoService.addSunlight(50)}>
              Add 50
            </Button>
            <Button size="sm" variant="secondary" onClick={() => demoService.addSunlight(500)}>
              Add 500
            </Button>
          </div>
        </div>
        <div className="space-y-2 rounded-[14px] bg-panel p-4">
          <p className="text-[14px] font-semibold">Other members</p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={!waiting}
              onClick={() => demoService.mentorReplies("accepted")}
            >
              Mentor accepts
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!waiting}
              onClick={() => demoService.mentorReplies("declined")}
            >
              Mentor declines
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!waiting}
              onClick={() => demoService.mentorReplies("expired")}
            >
              Request expires
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={s.partner.invite?.status !== "pending"}
              onClick={() => partnerService.demoAccept()}
            >
              Partner accepts invite
            </Button>
          </div>
          {!waiting && (
            <p className="text-[13px] text-muted">
              Send a mentor request to try the mentor replies.
            </p>
          )}
        </div>
        <div className="space-y-2 rounded-[14px] bg-panel p-4">
          <p className="text-[14px] font-semibold">Account states</p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                demoService.suspend();
                router.push("/suspended");
              }}
            >
              Simulate a suspension
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                demoService.worstCase();
                toast("Worst-case data loaded");
              }}
            >
              Load worst-case data
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                demoService.reset();
                toast("Demo data reset");
                router.push("/feed");
              }}
            >
              Reset demo data
            </Button>
          </div>
        </div>
        <div className="rounded-[14px] bg-panel p-4 text-[14px] leading-relaxed">
          <p className="font-semibold">Sample values (still open in the PRD)</p>
          <ul className="tabular mt-1 text-ink-soft">
            <li>
              {CREDITS.freePerMonth} free credits a month · question {CREDITS.questionCost} ·
              appointment list {CREDITS.appointmentListCost} · low warning at {CREDITS.lowWarning}
            </li>
            <li>
              Packs:{" "}
              {CREDITS.packs.map((p) => `${p.name} ${p.credits} for $${p.price}`).join(" · ")}
            </li>
            <li>Demo sign-in: annie.m@grove.test / sunlight-demo</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

type Item = {
  id: string;
  label: string;
  Icon: LucideIcon;
  status?: (s: State) => string;
  danger?: boolean;
};

/* The sections, grouped the way people look for them. */
const GROUPS: { heading: string; items: Item[] }[] = [
  {
    heading: "Account",
    items: [
      { id: "account", label: "Account", Icon: UserRound, status: (s) => s.me.email },
      {
        id: "journey",
        label: "Your journey",
        Icon: Compass,
        status: (s) =>
          !s.me.healthConsent
            ? "Not shared"
            : s.me.diagnoses.length
              ? s.me.diagnoses.slice(0, 2).join(", ")
              : "Not set",
      },
      {
        id: "about",
        label: "About you",
        Icon: IdCard,
        status: (s) => s.me.gender || "Not set",
      },
      {
        id: "community",
        label: "Your community",
        Icon: Trees,
        status: (s) => (s.me.community ? COMMUNITIES[s.me.community].name : "Not chosen"),
      },
      {
        id: "looking",
        label: "What you're looking for",
        Icon: HeartHandshake,
        status: (s) => s.me.lookingFor[0] ?? "Not set",
      },
      {
        id: "notifications",
        label: "Notifications",
        Icon: Bell,
        status: (s) =>
          s.me.notify.pauseAll ? "Optional emails paused" : "One daily email at most",
      },
    ],
  },
  {
    heading: "Privacy and safety",
    items: [
      {
        id: "privacy",
        label: "Privacy and messaging",
        Icon: Lock,
        status: (s) =>
          `Messages from ${s.me.messagePolicy === "anyone" ? "anyone" : s.me.messagePolicy === "following" ? "people you follow" : "no one"}`,
      },
      {
        id: "consent",
        label: "Health-data consent",
        Icon: ShieldCheck,
        status: (s) => (s.me.healthConsent ? "Given" : "Withdrawn"),
      },
      {
        id: "blocked",
        label: "Blocked members",
        Icon: Ban,
        status: (s) => (s.blocked.length ? plural(s.blocked.length, "member") : "No one"),
      },
    ],
  },
  {
    heading: "People",
    items: [
      {
        id: "partner",
        label: "Partner",
        Icon: UsersRound,
        status: (s) => (s.partner.linked ? `Linked with ${s.partner.firstName}` : "Not linked"),
      },
      {
        id: "mentoring",
        label: "Mentoring",
        Icon: Sprout,
        status: (s) => (s.me.mentoring.on ? (s.me.mentoring.paused ? "Paused" : "On") : "Off"),
      },
    ],
  },
  {
    heading: "Membership",
    items: [
      {
        id: "credits",
        label: "AI credits",
        Icon: Sparkles,
        status: (s) => plural(creditTotal(s), "credit"),
      },
      {
        id: "data",
        label: "Download my data",
        Icon: Download,
        status: () => "A copy of everything you've shared",
      },
      { id: "delete", label: "Delete my account", Icon: Trash2, danger: true },
    ],
  },
];
const ALL = GROUPS.flatMap((g) => g.items.map((i) => i.id)).concat("prototype");

/* The open section is the URL hash, so deep links and Back both work. */
const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const readHash = () => window.location.hash.slice(1);
function open(id: string) {
  history.pushState(null, "", id ? `#${id}` : window.location.pathname);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  window.scrollTo({ top: 0 });
}

/* `fallback` marks the section desktop opens by default: highlighted there,
   but not on a phone, where nothing is open yet. */
function NavRow({
  item,
  s,
  active,
  fallback,
}: {
  item: Item;
  s: State;
  active: boolean;
  fallback?: boolean;
}) {
  const { Icon } = item;
  const status = item.status?.(s);
  return (
    <li>
      <a
        href={`#${item.id}`}
        onClick={(e) => {
          e.preventDefault();
          if (!active) requestLeave(() => open(item.id));
        }}
        aria-current={active ? "page" : undefined}
        className={`press flex min-h-14 items-center gap-3 rounded-[14px] px-3 py-2.5 ${
          active
            ? "bg-white ring-1 ring-line-strong"
            : fallback
              ? "hover:bg-raised lg:bg-white lg:ring-1 lg:ring-line-strong"
              : "hover:bg-raised"
        }`}
      >
        <span
          aria-hidden
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-[10px] ${item.danger ? "bg-danger-soft text-danger" : active ? "bg-accent text-white" : fallback ? "bg-raised text-ink-soft lg:bg-accent lg:text-white" : "bg-raised text-ink-soft"}`}
        >
          <Icon size={18} strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block text-[15px] font-semibold ${item.danger ? "text-danger" : "text-ink"}`}
          >
            {item.label}
          </span>
          {status && <span className="block truncate text-[13px] text-muted">{status}</span>}
        </span>
        <ChevronRight
          size={18}
          aria-hidden
          className={`shrink-0 text-muted ${active ? "lg:text-ink" : ""}`}
        />
      </a>
    </li>
  );
}

export default function SettingsPage() {
  const s = useStore();
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const current = ALL.includes(hash) ? hash : "";
  // Desktop always shows a section; a phone shows the list until you pick one.
  const shown = current || "account";
  const proto = {
    id: "prototype",
    label: "Prototype tools",
    Icon: FlaskConical,
    status: () => "Not part of the product",
  } satisfies Item;

  const page = (() => {
    switch (shown) {
      case "privacy":
        return <Privacy s={s} />;
      case "journey":
        return <Journey key={s.me.healthConsent ? "c" : "n"} s={s} />;
      case "about":
        return <AboutYou s={s} />;
      case "community":
        return <Community s={s} />;
      case "looking":
        return <LookingFor s={s} />;
      case "consent":
        return <Consent s={s} />;
      case "notifications":
        return <Notifications s={s} />;
      case "partner":
        return <Partner s={s} />;
      case "mentoring":
        return <Mentoring s={s} />;
      case "credits":
        return <Credits s={s} />;
      case "blocked":
        return <Blocked s={s} />;
      case "data":
        return <Data s={s} />;
      case "delete":
        return <DeleteAccount s={s} />;
      case "prototype":
        return s.demo ? <PrototypeTools s={s} /> : <Account s={s} />;
      default:
        return <Account s={s} />;
    }
  })();

  return (
    <>
      <div className={current ? "sr-only lg:not-sr-only" : ""}>
        <PageHeader title="Settings" lede="Your account, privacy and the people you share with." />
      </div>
      <div className="lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-10">
        <nav
          aria-label="Settings sections"
          className={`lg:sticky lg:top-8 ${current ? "hidden lg:block" : ""}`}
        >
          {GROUPS.map((g) => (
            <div key={g.heading} className="mb-5">
              <h2 className="mb-1.5 px-3 text-[13px] font-semibold text-muted">{g.heading}</h2>
              <ul className="space-y-0.5">
                {g.items.map((i) => (
                  <NavRow
                    key={i.id}
                    item={i}
                    s={s}
                    active={current === i.id}
                    fallback={!current && i.id === "account"}
                  />
                ))}
              </ul>
            </div>
          ))}
          {/* The prototype tools drive the offline demo; a real account has nothing for them. */}
          {s.demo && (
            <ul className="mt-2 border-t border-line pt-3">
              <NavRow item={proto} s={s} active={current === "prototype"} />
            </ul>
          )}
        </nav>
        <div className={`min-w-0 ${current ? "" : "hidden lg:block"}`}>
          <a
            href="/settings"
            onClick={(e) => {
              e.preventDefault();
              requestLeave(() => open(""));
            }}
            className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-semibold text-muted hover:text-ink lg:hidden"
          >
            <ArrowLeft size={16} /> Settings
          </a>
          <div key={shown} className="rise">
            {page}
          </div>
        </div>
      </div>
    </>
  );
}
