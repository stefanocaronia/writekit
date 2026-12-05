// Types only: the UI never loads the Node code of the snapshot at run time.
import type { ProjectSnapshot } from "../../../snapshot/index.ts";

export type { ProjectSnapshot, NavigationItem, NavigationKind, Collection, CollectionEntry, BuildOutput, BuildChanges } from "../../../snapshot/index.ts";

export type Issue = ProjectSnapshot["check"]["issues"][number];
export type IssueArea = Issue["area"];
export type IssueLevel = Issue["level"];
export type ProjectStats = NonNullable<ProjectSnapshot["stats"]>;
export type ChapterEntry = ProjectSnapshot["chapters"][number];
export type PlanningDocument = ProjectSnapshot["documents"][number];
export type OutlineEntry = ProjectSnapshot["outline"][number];
export type TimelineEntry = ProjectSnapshot["timeline"][number];
export type BookDetails = NonNullable<ProjectSnapshot["book"]>;
export type BookExtension = BookDetails["plugins"][number];
export type Translation = ProjectSnapshot["translations"][number];
export type TranslationFile = Translation["items"][number];
export type TranslationSource = NonNullable<ProjectSnapshot["translationOf"]>;
