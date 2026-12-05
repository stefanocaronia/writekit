/**
 * writekit — public Node API
 *
 * Import functions directly:
 *   import { loadConfig, loadChapters, buildFormat } from "writekit";
 */

// Project loading
export { loadConfig, loadChapters, loadContributors, loadParts, loadBackcover, parseFrontmatter } from "./project/parse.js";
export type { BookConfig, Chapter, Contributor, PartInfo, SectionKind } from "./project/parse.js";

// Typography
export { loadTypography } from "./support/typography.js";
export type { Typography } from "./support/typography.js";

// Type system
export { loadType, allTypeNames, hasType, resolveTypeFile } from "./project/project-type.js";
export type { ProjectType, TypeFeatures, Section, SampleFile, FrontmatterSchema, ReferenceTarget } from "./project/project-type.js";

// Build (registry-based — specify format by name)
export { buildFormat, hasFormat, allFormatNames, builtinFormatNames } from "./formats/format-registry.js";
export type { FormatBuildContext, FormatBuildResult, FormatPlugin } from "./formats/format-registry.js";

// Print presets
export { getPreset, presetNames, resolvePrintPreset } from "./formats/print-presets.js";
export type { PrintPreset } from "./formats/print-presets.js";

// Check & sync
export { checkProject, type CheckResult } from "./check/index.js";
export type { CheckIssue, ValidationIssue, IssueArea } from "./project/schema.js";
export { syncProject } from "./commands/sync.js";

// Statistics
export { computeStats } from "./project/stats.js";
export type { ProjectStats, ChapterStats, DraftStats } from "./project/stats.js";

// Project snapshot (read-only view of a whole project)
export {
    loadProjectSnapshot,
    loadCollections,
    loadPlanningDocuments,
    loadReferenceMaterial,
    loadBookDetails,
    loadTranslations,
    loadTranslationSource,
} from "./snapshot/index.js";
export type {
    ProjectSnapshot,
    SnapshotProject,
    SnapshotChapter,
    SnapshotOutlineChapter,
    SnapshotNote,
    SnapshotTimelineEvent,
    SnapshotFile,
    SnapshotBook,
    SnapshotPlugin,
    SnapshotTranslation,
    SnapshotTranslationSource,
    OutlineChapter,
    TimelineEvent,
    PlanningDocument,
    PlanningDocumentState,
    Collection,
    CollectionEntry,
    CollectionSection,
    CollectionReference,
    CollectionAppearance,
    BuildOutput,
    BuildChanges,
    ChangedChapter,
    UpdatedChapter,
    NavigationItem,
    NavigationKind,
} from "./snapshot/index.js";

// Translation
export {
    loadTranslationConfig,
    resolveSourceDir,
    loadGlossary,
    extractGlossary,
    getTranslationStatus,
    countTranslationStatuses,
    glossaryProgress,
    verifyTranslation,
    syncTranslation,
    scaffoldManuscript,
    buildTranslationConfig,
    serializeGlossary,
} from "./project/translation.js";
export type {
    TranslationConfig,
    TranslationGlossary,
    GlossaryEntry,
    FileStatus,
    GlossaryProgress,
    VerifyIssue,
    SyncResult,
} from "./project/translation.js";

// Utilities
export { fileExists, dirExists, assertProject, frontmatter, bookFilename } from "./support/fs-utils.js";
export { supportedLanguages, getLabels } from "./support/i18n.js";
export type { Labels } from "./support/i18n.js";
export { slugify, padNumber } from "./support/slug.js";
export { countWords } from "./support/words.js";
