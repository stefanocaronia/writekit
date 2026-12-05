import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkProject } from "../src/commands/check";

const ROOT = process.cwd();
const CLI = `node ${join(ROOT, "dist", "cli.js")}`;
const SANDBOX = join(ROOT, "sandbox");
const CHECK_DIR = join(SANDBOX, "test-crossrefs");
const DRAFT_DIR = join(SANDBOX, "test-draft-tracking");
const TIMELINE_DIR = join(SANDBOX, "test-timeline-validation");

function run(cmd: string, cwd?: string): string {
    return execSync(cmd, {
        cwd: cwd ?? ROOT,
        encoding: "utf-8",
        timeout: 30_000,
    });
}

describe("cross-reference validation", () => {
    beforeAll(() => {
        rmSync(CHECK_DIR, { recursive: true, force: true });
        mkdirSync(SANDBOX, { recursive: true });
    });

    afterAll(() => {
        rmSync(CHECK_DIR, { recursive: true, force: true });
        rmSync(DRAFT_DIR, { recursive: true, force: true });
        rmSync(TIMELINE_DIR, { recursive: true, force: true });
    });

    it("warns about missing novel cross references", async () => {
        run(`${CLI} init test-crossrefs --yes --type novel`, SANDBOX);

        writeFileSync(join(CHECK_DIR, "manuscript", "01-chapter-one.md"), `---
chapter: 1
title: Chapter One
pov: Ghost
draft: 1
---

# Chapter One

Text.
`, "utf-8");

        writeFileSync(join(CHECK_DIR, "outline", "chapters", "01.md"), `---
chapter: 1
title: Chapter One
pov: Ghost
characters:
  - Ghost
location: Lost City
---

# Chapter 1

Outline.
`, "utf-8");

        writeFileSync(join(CHECK_DIR, "characters", "protagonist.md"), `---
name: Real Person
role: protagonist
relationships:
  - character: Ghost
---

# Real Person
`, "utf-8");

        const result = await checkProject(CHECK_DIR);

        expect(result.warnings.some((msg) => msg.includes('manuscript/01-chapter-one.md: pov "Ghost" not found in characters/'))).toBe(true);
        expect(result.warnings.some((msg) => msg.includes('outline/chapters/01.md: character "Ghost" not found in characters/'))).toBe(true);
        expect(result.warnings.some((msg) => msg.includes('outline/chapters/01.md: location "Lost City" not found in world/'))).toBe(true);
        expect(result.warnings.some((msg) => msg.includes('characters/protagonist.md: relationship target "Ghost" not found in characters/'))).toBe(true);

        expect(result.issues.length).toBeGreaterThan(0);
        for (const item of result.issues) {
            expect(typeof item.code).toBe("string");
            expect(typeof item.area).toBe("string");
        }
        expect(result.issues.filter((i) => i.level === "error").map((i) => i.message)).toEqual(result.errors);
        expect(result.issues.filter((i) => i.level === "warning").map((i) => i.message)).toEqual(result.warnings);

        const references = result.issues.filter((i) => i.code === "references.missing");
        expect(references.every((i) => i.area === "references")).toBe(true);
        expect(references.find((i) => i.message.includes('pov "Ghost"') && i.file === "manuscript/01-chapter-one.md")).toBeDefined();
        expect(references.find((i) => i.message.includes('location "Lost City"'))?.file).toBe("outline/chapters/01.md");
        expect(references.find((i) => i.message.includes('relationship target "Ghost"'))?.file).toBe("characters/protagonist.md");
    });

    it("reports a missing required file as a structured error", async () => {
        rmSync(join(CHECK_DIR, "synopsis.md"), { force: true });

        const result = await checkProject(CHECK_DIR);
        const missing = result.issues.find((i) => i.code === "structure.file.missing");

        expect(missing).toMatchObject({
            level: "error",
            area: "structure",
            file: "synopsis.md",
            message: "Missing required file: synopsis.md",
        });
    });

    it("warns about missing concept and argument references", async () => {
        const essayDir = join(SANDBOX, "test-crossrefs-essay");
        rmSync(essayDir, { recursive: true, force: true });
        run(`${CLI} init test-crossrefs-essay --yes --type essay`, SANDBOX);

        writeFileSync(join(essayDir, "concepts", "example.md"), `---
term: Soundscape
related:
  - Missing Concept
---

# Soundscape
`, "utf-8");

        writeFileSync(join(essayDir, "arguments", "example.md"), `---
claim: Silence matters
related:
  - Missing Argument
---

# Silence matters
`, "utf-8");

        const result = await checkProject(essayDir);

        expect(result.warnings.some((msg) => msg.includes('concepts/example.md: related reference "Missing Concept" not found in concepts/ or arguments/'))).toBe(true);
        expect(result.warnings.some((msg) => msg.includes('arguments/example.md: related reference "Missing Argument" not found in concepts/ or arguments/'))).toBe(true);
        const related = result.issues.find((i) => i.message.includes('related reference "Missing Concept"'));
        expect(related).toMatchObject({ code: "references.missing", area: "references", file: "concepts/example.md" });

        rmSync(essayDir, { recursive: true, force: true });
    });

    it("warns when draft tracking is inconsistent", async () => {
        rmSync(DRAFT_DIR, { recursive: true, force: true });
        run(`${CLI} init test-draft-tracking --yes --type novel`, SANDBOX);

        writeFileSync(join(DRAFT_DIR, "manuscript", "01-chapter-one.md"), `---
chapter: 1
title: Chapter One
draft: 2
---

# Chapter One

Text.
`, "utf-8");

        writeFileSync(join(DRAFT_DIR, "manuscript", "02-chapter-two.md"), `---
chapter: 2
title: Chapter Two
draft: 0
---

# Chapter Two

Text.
`, "utf-8");

        writeFileSync(join(DRAFT_DIR, "manuscript", "03-chapter-three.md"), `---
chapter: 3
title: Chapter Three
---

# Chapter Three

Text.
`, "utf-8");

        const result = await checkProject(DRAFT_DIR);

        expect(result.warnings.some((msg) => msg.includes("manuscript/02-chapter-two.md: draft should be a positive integer"))).toBe(true);
        expect(result.warnings.some((msg) => msg.includes("manuscript/03-chapter-three.md: missing draft while draft tracking is enabled in other chapters"))).toBe(true);
        expect(result.issues.find((i) => i.code === "drafts.invalid")).toMatchObject({ area: "drafts", file: "manuscript/02-chapter-two.md" });
        expect(result.issues.find((i) => i.code === "drafts.missing")).toMatchObject({ area: "drafts", file: "manuscript/03-chapter-three.md" });
    });

    it("warns when timeline chapters are invalid or out of order", async () => {
        rmSync(TIMELINE_DIR, { recursive: true, force: true });
        run(`${CLI} init test-timeline-validation --yes --type novel`, SANDBOX);

        writeFileSync(join(TIMELINE_DIR, "manuscript", "01-chapter-one.md"), `---
chapter: 1
title: Chapter One
draft: 1
---

# Chapter One

Text.
`, "utf-8");

        writeFileSync(join(TIMELINE_DIR, "manuscript", "02-chapter-two.md"), `---
chapter: 2
title: Chapter Two
draft: 1
---

# Chapter Two

Text.
`, "utf-8");

        writeFileSync(join(TIMELINE_DIR, "timeline.yaml"), `events:
  - date: day 1
    description: Second chapter event
    chapter: "2"
  - date: day 2
    description: Flashback
    chapter: "1"
  - date: day 3
    description: Missing chapter
    chapter: "99"
`, "utf-8");

        const result = await checkProject(TIMELINE_DIR);

        expect(result.warnings.some((msg) => msg.includes('timeline.yaml: event 2 ("Flashback") points back to chapter 1 after chapter 2'))).toBe(true);
        expect(result.warnings.some((msg) => msg.includes("timeline.yaml: event 3 refers to missing chapter 99"))).toBe(true);
        expect(result.issues.find((i) => i.code === "timeline.order")).toMatchObject({ area: "timeline", file: "timeline.yaml" });
        expect(result.issues.find((i) => i.code === "timeline.chapter.missing")).toMatchObject({ area: "timeline", file: "timeline.yaml" });
    });

    it("allows nonlinear timelines when explicitly enabled", async () => {
        rmSync(TIMELINE_DIR, { recursive: true, force: true });
        run(`${CLI} init test-timeline-validation --yes --type novel`, SANDBOX);

        const configPath = join(TIMELINE_DIR, "config.yaml");
        const config = readFileSync(configPath, "utf-8");
        writeFileSync(configPath, `${config}
type_options:
  timeline:
    allow_non_linear: true
`, "utf-8");

        writeFileSync(join(TIMELINE_DIR, "manuscript", "01-chapter-one.md"), `---
chapter: 1
title: Chapter One
draft: 1
---

# Chapter One

Text.
`, "utf-8");

        writeFileSync(join(TIMELINE_DIR, "manuscript", "02-chapter-two.md"), `---
chapter: 2
title: Chapter Two
draft: 1
---

# Chapter Two

Text.
`, "utf-8");

        writeFileSync(join(TIMELINE_DIR, "timeline.yaml"), `events:
  - date: day 1
    description: Second chapter event
    chapter: "2"
  - date: day 2
    description: Flashback
    chapter: "1"
  - date: day 3
    description: Missing chapter
    chapter: "99"
`, "utf-8");

        const result = await checkProject(TIMELINE_DIR);

        expect(result.warnings.some((msg) => msg.includes('points back to chapter 1 after chapter 2'))).toBe(false);
        expect(result.warnings.some((msg) => msg.includes("timeline.yaml: event 3 refers to missing chapter 99"))).toBe(true);
    });
});

describe("references declared in type.yaml", () => {
    const LOCAL_DIR = join(SANDBOX, "test-local-type-refs");

    function writeLocalProject(withReferences: boolean): void {
        rmSync(LOCAL_DIR, { recursive: true, force: true });
        for (const dir of ["types/atlas", "manuscript", "places"]) {
            mkdirSync(join(LOCAL_DIR, dir), { recursive: true });
        }
        const references = withReferences ? `
        references:
            place: places` : "";
        writeFileSync(join(LOCAL_DIR, "types", "atlas", "type.yaml"), `name: Atlas
description: Local type with references
sections: [content]
dirs: [manuscript, places]
files: []
add_commands: []
reports: []
schemas:
    manuscript:
        required: [title]
        optional: [chapter, place]${references}
    places:
        required: [name]
        optional: []
        key: name
`, "utf-8");
        writeFileSync(join(LOCAL_DIR, "config.yaml"), `type: atlas
title: Atlas
author: Someone
language: en
`, "utf-8");
        writeFileSync(join(LOCAL_DIR, "places", "harbour.md"), `---
name: Harbour
---

# Harbour
`, "utf-8");
        writeFileSync(join(LOCAL_DIR, "manuscript", "01-start.md"), `---
chapter: 1
title: Start
place: Nowhere
---

# Start
`, "utf-8");
        writeFileSync(join(LOCAL_DIR, "manuscript", "02-harbour.md"), `---
chapter: 2
title: Harbour
place: harbour
---

# Harbour
`, "utf-8");
    }

    afterAll(() => {
        rmSync(LOCAL_DIR, { recursive: true, force: true });
    });

    it("warns about a reference declared by a local type", async () => {
        writeLocalProject(true);

        const result = await checkProject(LOCAL_DIR);
        const references = result.issues.filter((i) => i.code === "references.missing");

        expect(references).toHaveLength(1);
        expect(references[0]).toMatchObject({
            level: "warning",
            area: "references",
            file: "manuscript/01-start.md",
            message: 'manuscript/01-start.md: place "Nowhere" not found in places/',
        });
    });

    it("does not check references a local type does not declare", async () => {
        writeLocalProject(false);

        const result = await checkProject(LOCAL_DIR);

        expect(result.issues.filter((i) => i.area === "references")).toHaveLength(0);
    });
});
