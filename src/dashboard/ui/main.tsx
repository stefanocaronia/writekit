import { render } from "preact";
import { App } from "./app.tsx";
import { isLive, readEmbeddedSnapshot } from "./data/index.ts";
import { applyDocumentLanguage, chooseLanguage, readEmbeddedLocales, readStoredLanguage, requestedLanguage } from "./i18n/index.ts";
import "./styles/index.css";

const root = document.getElementById("app");

if (root) {
    const snapshot = readEmbeddedSnapshot();
    const locales = readEmbeddedLocales();
    const language = chooseLanguage(locales.languages.map((option) => option.code), {
        requested: requestedLanguage(window.location.search),
        stored: readStoredLanguage(() => window.localStorage),
        preferred: navigator.languages,
        project: snapshot.project.language,
    });

    // Before the first paint, so a right-to-left page never flashes left to right.
    applyDocumentLanguage(document.documentElement, language);
    render(<App initialSnapshot={snapshot} live={isLive()} locales={locales} initialLanguage={language} />, root);
}
