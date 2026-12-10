/* Prototype values for fields the API doesn't send yet. Where a screen in the approved prototype
   showed a value the backend can't fill (a group's "Who it's for", posts this week, another
   member's Sunlight, a mentor's topics and places, an article's next review date), the screen shows
   the prototype's value instead, marked as a sample (`SampleTag` / `SampleValue`). A real value from
   the API always wins.

   TODO(api): Jira FG-60, FG-57, FG-58. A mentor's places, the next review date and the Groups
   list's weekly count are outside the PRD, so no backend ask. When the backend sends these, delete
   this file and its call sites (grep "prototype-fill"); each screen then reads the real field. */

import { GROUPS } from "@/lib/mock-server/seed/groups";
import { MEMBERS } from "@/lib/mock-server/seed/members";
import { LEVELS, levelIndex } from "@/lib/rules/sunlight";
import type { Article, Group, Member, MentorProfile } from "@/types/domain";

/** A value and whether it is the prototype's stand-in. */
export interface Filled<T> {
  value: T;
  sample: boolean;
}

const real = <T>(value: T): Filled<T> => ({ value, sample: false });
const stand = <T>(value: T): Filled<T> => ({ value, sample: true });

/** A stable small number from an id, so a stand-in doesn't change between renders or visits. */
function pick(id: string, n: number) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return n > 0 ? h % n : 0;
}

const seedGroup = (g: Group) => GROUPS.find((x) => x.name.toLowerCase() === g.name.toLowerCase());
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "Who it's for" (FG-60): the prototype group of the same name, else a line in its wording. */
export function whoForOf(g: Group): Filled<string> {
  if (g.whoFor || g.sample) return real(g.whoFor);
  const seed = seedGroup(g);
  if (seed) return stand(seed.whoFor);
  if (g.type === "Diagnosis") return stand(`Anyone with ${lc(g.name)}, or looking into it.`);
  if (g.type === "Stage") return stand(`Anyone in ${lc(g.name)} or preparing for it.`);
  return stand(`Anyone who wants to talk about ${lc(g.name)}.`);
}

/** Posts this week (FG-60 for the public group page; no ask elsewhere): the prototype group of the
    same name, else one of its counts. */
export function postsThisWeekOf(g: Group): Filled<number> {
  if (g.postsThisWeek !== undefined) return real(g.postsThisWeek);
  const counts = GROUPS.map((x) => x.postsThisWeek ?? 0).filter(Boolean);
  return stand(seedGroup(g)?.postsThisWeek ?? counts[pick(g.id, counts.length)] ?? 12);
}

/** Another member's Sunlight (FG-57): a value inside their tree level's range. */
export function sunlightOf(m: Member): Filled<number> {
  if (m.sunlight !== undefined) return real(m.sunlight);
  const i = Math.max(0, levelIndex(m.level));
  const from = LEVELS[i]?.at ?? 0;
  const to = LEVELS[i + 1]?.at ?? from + 1000;
  return stand(from + pick(m.id, to - from));
}

const SEED_MENTORS = MEMBERS.flatMap((m) => (m.mentor ? [m.mentor] : []));

/** What a matched mentor helps with (FG-58): their own journey, else a prototype mentor's
    topics. */
export function helpsWithOf(m: Member): Filled<string[]> {
  const mine = m.mentor?.helpsWith ?? [];
  if (mine.length || m.sample) return real(mine);
  const journey = [...m.diagnoses, ...m.paths, ...m.stages].slice(0, 3);
  if (journey.length) return stand(journey);
  return stand(SEED_MENTORS[pick(m.id, SEED_MENTORS.length)]?.helpsWith ?? []);
}

/** A mentor's open places (not in the PRD, no ask): the prototype mentor's capacity, as
    "Room for N more". */
export function roomOf(m: Member, mentor: MentorProfile): Filled<number> {
  if (!mentor.placesUnknown) {
    return real(Math.max(0, mentor.capacity - mentor.activeMentees - mentor.waiting));
  }
  const seed = SEED_MENTORS[pick(m.id, SEED_MENTORS.length)];
  return stand(Math.max(1, (seed?.capacity ?? 3) - (seed?.activeMentees ?? 1)));
}

/** An article's next review (not in the PRD for members, no ask): a year after the last one, as
    the prototype's articles had. */
export function nextReviewOf(a: Article): Filled<string> {
  if (a.nextReview || a.sample) return real(a.nextReview);
  const last = new Date(a.lastReviewed);
  if (!a.lastReviewed || Number.isNaN(last.getTime())) return real("");
  last.setFullYear(last.getFullYear() + 1);
  return stand(
    last.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
  );
}
