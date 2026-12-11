/* Answer options travel as codes ("recently_diagnosed") and show as labels ("Recently diagnosed").
   The catalogue comes from GET /api/v1/onboarding/options and is registered here once loaded; until
   then, a label's code is its snake_case form, which is how the backend writes them. A code nobody
   knows (an admin retired it) shows as nothing, never as the raw code (api-handoff "Option lists
   and codes"). Screens keep using the labels in `config/options.ts`. */

import {
  AGE_RANGES,
  CONNECT_STYLES,
  DIAGNOSES,
  GENDERS,
  JOURNEY_STAGES,
  LOOKING_FOR,
  PATHS,
  PRONOUNS,
  TOPIC_TAGS,
  TREATMENTS,
} from "@/config/options";
import type { CommunityId } from "@/types/domain";

interface OptionDto {
  code?: string | null;
  label?: string | null;
}

const toCode = new Map<string, string>();
const toLabel = new Map<string, string>();
/** Each list's codes in the admin's order (`avatar`, `diagnosis`…). */
const lists = new Map<string, string[]>();

function slug(label: string) {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Register the backend's catalogue (`lists` from GET /onboarding/options). */
export function registerOptions(catalogue: Record<string, OptionDto[]> | null | undefined) {
  for (const [key, options] of Object.entries(catalogue ?? {})) {
    if (!Array.isArray(options)) continue;
    const codes: string[] = [];
    for (const o of options) {
      if (!o.code) continue;
      codes.push(o.code);
      if (!o.label) continue;
      toCode.set(o.label, o.code);
      toLabel.set(o.code, o.label);
    }
    lists.set(key, codes);
  }
}

/** One list's codes in order; empty until the catalogue loads (guests never load it). */
export const listCodes = (key: string): readonly string[] => lists.get(key) ?? [];

/** Seed the fallback reverse map so codes decode before the catalogue loads. */
export function registerLabels(labels: readonly string[]) {
  for (const label of labels) {
    const code = slug(label);
    if (!toLabel.has(code)) toLabel.set(code, label);
  }
}

/** The backend's codes for the prototype's labels where they aren't simply the label in snake_case
    (the seeded lists, OptionListKey LookingFor and ConnectPreference): for the demo, with no
    catalogue loaded. */
const PROTOTYPE_CODES: Record<string, string> = {
  "People in my exact situation": "exact_situation",
  "Help preparing for doctor visits": "doctor_visits",
  "Support as a partner, or for my partner": "partner_support",
  "A mentor who has been through it": "mentor",
  "Hope from success stories": "success_stories",
  "A safe place to vent": "safe_place_to_vent",
  "Just exploring for now": "just_exploring",
  "Reading and learning first": "reading_first",
  "Talking in groups": "groups",
  "One-to-one conversations": "one_to_one",
  "A mix of everything": "mix",
  "I am a partner / spouse": "partner_or_spouse",
};

export function codeOf(label: string): string {
  return toCode.get(label) ?? PROTOTYPE_CODES[label] ?? slug(label);
}

export function labelOf(code: string): string {
  return toLabel.get(code) ?? "";
}

/** One list's labels in the admin's order, without retired options; the prototype's list
    (`config/options.ts`) while the catalogue hasn't loaded (the demo, guests). Keys as the API
    names them: journeyStage, treatment, diagnosis, pathToParenthood, genderIdentity, pronouns,
    ageRange, lookingFor, connectPreference, avatar, topicTag. */
export function optionLabels(key: string, fallback: readonly string[]): readonly string[] {
  const labels = listCodes(key).map(labelOf).filter(Boolean);
  return labels.length ? labels : fallback;
}

/** The options the app's own logic depends on: the backend's system options (OptionCodes), which
    admins can't retire, each with the prototype's label for when no catalogue is loaded. */
export const OPTION = {
  pursuingTreatment: ["pursuing_treatment", "Pursuing treatment"],
  partnerOrSpouse: ["partner_or_spouse", "I am a partner / spouse"],
  other: ["other", "Other"],
  selfDescribe: ["self_describe", "Prefer to self-describe"],
  preferNotToSay: ["prefer_not_to_say", "Prefer not to say"],
  mentor: ["mentor", "A mentor who has been through it"],
  successStories: ["success_stories", "Hope from success stories"],
  partnerSupport: ["partner_support", "Support as a partner, or for my partner"],
} as const satisfies Record<string, readonly [string, string]>;
export type OptionRef = (typeof OPTION)[keyof typeof OPTION];

/** Whether a chosen label is that option, whatever the admin has renamed it to. */
export const isOption = (label: string, [code, proto]: OptionRef) =>
  label === proto || (!!label && toCode.get(label) === code);

/** Whether a list of chosen labels includes that option. */
export const hasOption = (labels: readonly string[], opt: OptionRef) =>
  labels.some((l) => isOption(l, opt));

/** The option's current label, to preselect it. */
export const optionLabel = ([code, proto]: OptionRef) => toLabel.get(code) || proto;

/* ----------------------------------------------------------- Communities */

const communityIds = new Map<CommunityId, string>();
const communityKeys = new Map<string, CommunityId>();
const communityText = new Map<CommunityId, { name: string; description: string }>();

/** The two communities arrive as ids with names; the screens know them as "womens" / "partners". */
export function registerCommunities(
  list: { id: string; name?: string | null; description?: string | null }[] | null | undefined,
) {
  for (const c of list ?? []) {
    const key: CommunityId = /women/i.test(c.name ?? "") ? "womens" : "partners";
    communityIds.set(key, c.id);
    communityKeys.set(c.id, key);
    communityText.set(key, { name: c.name ?? "", description: c.description ?? "" });
  }
}

/** A community's name and description as the admins wrote them, each falling back to the
    prototype's words when the API leaves it blank. */
export function communityInfo(
  key: CommunityId,
  fallback: { name: string; blurb: string },
): { name: string; blurb: string } {
  const c = communityText.get(key);
  return { name: c?.name || fallback.name, blurb: c?.description || fallback.blurb };
}
export const communityKey = (id: string | null | undefined): CommunityId | "" =>
  (id && communityKeys.get(id)) || "";
export const communityIdOf = (key: CommunityId | ""): string | undefined =>
  key ? communityIds.get(key) : undefined;

/** Pronouns come back as a code or as the member's own words ("Prefer to self-describe"): decode
    a code, keep the words, and drop a code nobody knows. */
export function pronounsText(v: string | null | undefined): string | undefined {
  if (!v) return undefined;
  if (!/^[a-z0-9_]+$/.test(v)) return v;
  return labelOf(v) || undefined;
}

export const codesOf = (labels: readonly string[]) => labels.map(codeOf);
export const labelsOf = (codes: readonly (string | null)[] | null | undefined) =>
  (codes ?? [])
    .filter((c): c is string => !!c)
    .map(labelOf)
    .filter(Boolean);

// The backend's codes for these decode too before the catalogue loads.
for (const [label, code] of Object.entries(PROTOTYPE_CODES))
  if (!toLabel.has(code)) toLabel.set(code, label);

registerLabels([
  ...JOURNEY_STAGES,
  ...TREATMENTS,
  ...DIAGNOSES,
  ...PATHS,
  ...GENDERS,
  ...PRONOUNS,
  ...AGE_RANGES,
  ...LOOKING_FOR,
  ...CONNECT_STYLES,
  ...TOPIC_TAGS,
]);
