/* Help content for the Help page, signed in or out (plain queries: visitors have no session). */

import { useQuery } from "@tanstack/react-query";
import { type HelpDto, helpApi } from "./api";
import { HELP_FAQ } from "./faq";

const TEN_MINUTES = 10 * 60 * 1000;

/** The API's answers in their order; the prototype's while it has none (or can't be read). */
export function helpAnswers(d: HelpDto | null | undefined): { q: string; a: string }[] {
  const answers = [...(d?.answers ?? [])]
    .filter((x) => x.question && x.answer)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((x) => ({ q: x.question ?? "", a: x.answer ?? "" }));
  return answers.length ? answers : HELP_FAQ;
}

/** GET /help. A failed read answers null, and the page keeps the prototype's answers. */
export function useHelp() {
  return useQuery({
    queryKey: ["public", "help"],
    queryFn: () => helpApi.help().catch(() => null),
    staleTime: TEN_MINUTES,
  });
}

/** GET /community-guidelines. Null when it can't be read. */
export function useGuidelines() {
  return useQuery({
    queryKey: ["public", "guidelines"],
    queryFn: () => helpApi.guidelines().catch(() => null),
    staleTime: TEN_MINUTES,
  });
}

/** GET /crisis-resources, the lines shown under the 988 buttons. Empty when the API has none or
    can't be reached: the card's 988 buttons and fixed line still stand on their own. */
export function useCrisisResources() {
  const query = useQuery({
    queryKey: ["public", "crisis-resources"],
    queryFn: () => helpApi.crisisResources().catch(() => null),
    staleTime: TEN_MINUTES,
  });
  return (query.data?.resources ?? []).filter((line) => line.trim());
}
