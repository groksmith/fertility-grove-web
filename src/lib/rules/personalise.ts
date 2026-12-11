/* Which suggestions come first (PRD §5 L490–491, §11 signal 7): the blocks on onboarding screen 8
   and on home follow the member's "I'm looking for" and "How I like to connect" answers. Codes in,
   as the API writes them (OptionListKey LookingFor and ConnectPreference). */

export type Block = "groups" | "people" | "mentors" | "articles";

/** The order with no answers: the prototype's. */
export const DEFAULT_BLOCKS: readonly Block[] = ["groups", "people", "mentors", "articles"];

/** How strongly each answer pulls a block forward. Wanting a mentor outranks any connect style. */
const LOOKING_FOR: Record<string, Partial<Record<Block, number>>> = {
  mentor: { mentors: 4 },
  exact_situation: { people: 2 },
  trusted_information: { articles: 2 },
  doctor_visits: { articles: 1 },
  safe_place_to_vent: { groups: 2 },
  partner_support: { groups: 1 },
};
const CONNECT: Record<string, Partial<Record<Block, number>>> = {
  reading_first: { articles: 3 },
  groups: { groups: 3 },
  one_to_one: { people: 3, mentors: 1 },
};

/** The blocks in order: most pulled forward first, ties in the default order. */
export function blockOrder(
  lookingFor: readonly string[],
  connect: string | undefined,
  blocks: readonly Block[] = DEFAULT_BLOCKS,
): Block[] {
  const score = (b: Block) =>
    lookingFor.reduce((n, code) => n + (LOOKING_FOR[code]?.[b] ?? 0), 0) +
    (connect ? (CONNECT[connect]?.[b] ?? 0) : 0);
  return blocks
    .map((b, i) => ({ b, i, n: score(b) }))
    .sort((x, y) => y.n - x.n || x.i - y.i)
    .map(({ b }) => b);
}
