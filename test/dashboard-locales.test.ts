import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { supportedLanguages } from "../src/support/i18n";

// The dashboard's translation files are data people edit by hand: this suite is the check `npm test` runs on them.
const LOCALES_DIR = join(process.cwd(), "src", "dashboard", "locales");
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

const files = readdirSync(LOCALES_DIR).filter((name) => name.endsWith(".json")).sort();
const raw = Object.fromEntries(files.map((name) => [name.replace(/\.json$/, ""), readFileSync(join(LOCALES_DIR, name), "utf-8")]));

/** Every leaf of a translation file as "a.b.c" → value, in file order. */
function flatten(value: unknown, prefix = "", into: [string, unknown][] = []): [string, unknown][] {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        for (const [key, child] of Object.entries(value)) {
            flatten(child, prefix ? `${prefix}.${key}` : key, into);
        }
    } else {
        into.push([prefix, value]);
    }

    return into;
}

function placeholders(text: string): string[] {
    return [...new Set([...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((match) => match[1]))].sort();
}

function baseKey(key: string): string {
    return key.replace(PLURAL_SUFFIX, "");
}

function pluralForm(key: string): string | undefined {
    return key.match(PLURAL_SUFFIX)?.[1];
}

function parsed(code: string): unknown {
    return JSON.parse(raw[code]);
}

const english = new Map(flatten(parsed("en")) as [string, string][]);
const englishPluralKeys = new Set([...english.keys()].filter((key) => pluralForm(key)).map(baseKey));

describe("dashboard translation files", () => {
    it("ship exactly one file per language writekit supports", () => {
        expect(Object.keys(raw).sort()).toEqual([...supportedLanguages].sort());
    });

    for (const code of Object.keys(raw)) {
        describe(code, () => {
            it("is valid JSON, 2-space indented, with only text values", () => {
                const value = parsed(code);
                const text = raw[code].replace(/\r\n/g, "\n");

                expect(text).toBe(`${JSON.stringify(value, null, 2)}\n`);

                for (const [key, leaf] of flatten(value)) {
                    expect(typeof leaf, `${code}: ${key}`).toBe("string");
                    expect((leaf as string).trim().length, `${code}: ${key} is empty`).toBeGreaterThan(0);
                }
            });

            it("uses only keys that exist in English, in the English order", () => {
                const keys = flatten(parsed(code)).map(([key]) => key);

                for (const key of keys) {
                    const known = pluralForm(key) && englishPluralKeys.has(baseKey(key)) ? true : english.has(key);
                    expect(known, `${code}: "${key}" is not a key of en.json`).toBe(true);
                }

                const order = (list: string[]) => list.map(baseKey).filter((key, index, all) => all.indexOf(key) === index);
                const englishOrder = order([...english.keys()]);
                const own = order(keys);

                expect(own, `${code}: keys are not in the order of en.json`).toEqual(englishOrder.filter((key) => own.includes(key)));
            });

            it("keeps the placeholders of English", () => {
                for (const [key, value] of flatten(parsed(code)) as [string, string][]) {
                    const form = pluralForm(key);

                    if (form && englishPluralKeys.has(baseKey(key))) {
                        // A plural form may write the number out ("one chapter", the Arabic dual), so {{count}} may be left out except in "other".
                        const expected = placeholders(english.get(`${baseKey(key)}_other`) ?? "");
                        const own = placeholders(value);
                        const required = form === "other" ? expected : expected.filter((name) => name !== "count");

                        expect(own.filter((name) => !expected.includes(name)), `${code}: ${key} has unknown placeholders`).toEqual([]);
                        expect(required.filter((name) => !own.includes(name)), `${code}: ${key} lost placeholders`).toEqual([]);
                    } else {
                        expect(placeholders(value), `${code}: ${key}`).toEqual(placeholders(english.get(key) ?? ""));
                    }
                }
            });

            it("has exactly the plural forms of the language on every plural key it translates", () => {
                const forms = new Intl.PluralRules(code).resolvedOptions().pluralCategories.slice().sort();
                const found = new Map<string, string[]>();

                for (const [key] of flatten(parsed(code))) {
                    const form = pluralForm(key);

                    if (form && englishPluralKeys.has(baseKey(key))) {
                        found.set(baseKey(key), [...(found.get(baseKey(key)) ?? []), form]);
                    }
                }

                for (const [key, own] of found) {
                    expect(own.slice().sort(), `${code}: ${key}`).toEqual(forms);
                }
            });
        });
    }
});
