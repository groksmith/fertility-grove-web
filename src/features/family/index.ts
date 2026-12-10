// Barrel: named re-exports of what other layers consume.

export {
  activityText,
  familyKeys,
  type SharedView,
  toSharedView,
  useFamilyActivity,
  useFamilyNote,
  useFamilyNotes,
  usePastNote,
  usePastNotes,
  useSharedItem,
  useSharedItems,
} from "./hooks";
export {
  type FamilyInviteInput,
  type FamilyNoteInput,
  type FamilyShareInput,
  familyInviteSchema,
  familyNoteSchema,
  familyShareSchema,
} from "./schema";
export { familyService } from "./service";
export type { FamilyActivity, FamilyItem, FamilyItemKind, FamilyNote, NoteVersion } from "./types";
