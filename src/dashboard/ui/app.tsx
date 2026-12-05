import { useEffect, useMemo, useState } from "preact/hooks";
import { requestBuild, requestRefresh, subscribeToSnapshots, type ProjectSnapshot } from "./data/index.ts";
import { TranslatorContext, applyDocumentLanguage, createTranslator, storeLanguage, useTranslator, type EmbeddedLocales } from "./i18n/index.ts";
import { Sidebar, collectionHref, entryHref, manuscriptHref, notesHref, parseRoute, routeItem, translationsHref, type EntryInCollection, type Route } from "./navigation/index.ts";
import { Overview } from "./screens/overview/index.ts";
import { Problems } from "./screens/problems/index.ts";
import { Plan } from "./screens/plan/index.ts";
import { Outline } from "./screens/outline/index.ts";
import { Timeline } from "./screens/timeline/index.ts";
import { Manuscript } from "./screens/manuscript/index.ts";
import { CollectionScreen } from "./screens/collection/index.ts";
import { Statistics } from "./screens/statistics/index.ts";
import { Builds } from "./screens/builds/index.ts";
import { Notes } from "./screens/notes/index.ts";
import { Book } from "./screens/book/index.ts";
import { Translations } from "./screens/translations/index.ts";
import { Placeholder } from "./screens/placeholder/index.ts";
import { projectTitle } from "./format/index.ts";

interface AppProps
{
    initialSnapshot: ProjectSnapshot;
    live: boolean;
    locales: EmbeddedLocales;
    initialLanguage: string;
}

const BUILD_TIMEOUT_MILLISECONDS = 60_000;

/** The shell: the sidebar and the screen of the current hash, in the chosen language, kept current by the server when the page is live. */
export function App({ initialSnapshot, live, locales, initialLanguage }: AppProps)
{
    const [snapshot, setSnapshot] = useState(initialSnapshot);
    const [language, setLanguage] = useState(initialLanguage);
    const translator = useMemo(() => createTranslator(language, locales.catalogs), [language, locales]);
    const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
    const [connected, setConnected] = useState(true);
    const [building, setBuilding] = useState(false);

    useEffect(() => {
        const onHashChange = () => setRoute(parseRoute(window.location.hash));
        window.addEventListener("hashchange", onHashChange);
        return () => window.removeEventListener("hashchange", onHashChange);
    }, []);

    useEffect(() => subscribeToSnapshots((next) => {
        setSnapshot(next);
        setBuilding(false);
    }, setConnected), []);

    useEffect(() => {
        if (!building) {
            return;
        }

        const timer = setTimeout(() => setBuilding(false), BUILD_TIMEOUT_MILLISECONDS);
        return () => clearTimeout(timer);
    }, [building]);

    useEffect(() => {
        applyDocumentLanguage(document.documentElement, language);
    }, [language]);

    useEffect(() => {
        document.title = `${projectTitle(snapshot.project, translator)} — writekit`;
    }, [snapshot.project.title, translator]);

    const build = () => {
        setBuilding(true);
        void requestBuild();
    };

    const changeLanguage = (next: string) => {
        setLanguage(next);
        storeLanguage(() => window.localStorage, next);
    };

    // The address follows the selected chapter so it can be linked, without a history entry per arrow key.
    const selectChapter = (anchor: string) => {
        window.history.replaceState(null, "", manuscriptHref(anchor));
        setRoute({ kind: "manuscript", anchor });
    };

    // Likewise the selected entry of a collection; opening a related entry is a new place, with its own history entry.
    const selectEntry = (folder: string, entry: string) => {
        window.history.replaceState(null, "", collectionHref(folder, entry));
        setRoute({ kind: "collection", folder, entry });
    };

    // Likewise the selected note.
    const selectNote = (note: string) => {
        window.history.replaceState(null, "", notesHref(note));
        setRoute({ kind: "notes", note });
    };

    // Likewise the selected translation.
    const selectTranslation = (translation: string) => {
        window.history.replaceState(null, "", translationsHref(translation));
        setRoute({ kind: "translations", language: translation });
    };

    const openEntry = (target: EntryInCollection) => {
        window.location.hash = entryHref(target);
    };

    return (
        <TranslatorContext.Provider value={translator}>
            <div class="app">
                <Sidebar snapshot={snapshot} route={route} live={live} languages={locales.languages} onLanguageChange={changeLanguage} />
                <main class="app__main">
                    {live && !connected && <DisconnectedBanner />}
                    <Screen
                        snapshot={snapshot}
                        route={route}
                        live={live}
                        building={building}
                        onBuild={build}
                        onSelectChapter={selectChapter}
                        onSelectEntry={selectEntry}
                        onSelectNote={selectNote}
                        onSelectTranslation={selectTranslation}
                        onOpenEntry={openEntry}
                    />
                </main>
            </div>
        </TranslatorContext.Provider>
    );
}

interface ScreenProps
{
    snapshot: ProjectSnapshot;
    route: Route;
    live: boolean;
    building: boolean;
    onBuild: () => void;
    onSelectChapter: (anchor: string) => void;
    onSelectEntry: (folder: string, entry: string) => void;
    onSelectNote: (note: string) => void;
    onSelectTranslation: (translation: string) => void;
    onOpenEntry: (target: EntryInCollection) => void;
}

function Screen(props: ScreenProps)
{
    const { snapshot, route, live, building, onBuild, onSelectChapter, onSelectEntry, onSelectNote, onSelectTranslation, onOpenEntry } = props;
    const now = new Date();

    if (route.kind === "overview") {
        return <Overview snapshot={snapshot} live={live} now={now} building={building} onBuild={onBuild} />;
    }

    if (route.kind === "problems") {
        return <Problems snapshot={snapshot} live={live} now={now} onRefresh={() => void requestRefresh()} />;
    }

    if (route.kind === "plan") {
        return <Plan snapshot={snapshot} now={now} />;
    }

    if (route.kind === "manuscript") {
        return <Manuscript snapshot={snapshot} live={live} now={now} building={building} onBuild={onBuild} anchor={route.anchor} onSelect={onSelectChapter} />;
    }

    if (route.kind === "outline") {
        return <Outline snapshot={snapshot} />;
    }

    if (route.kind === "timeline") {
        return <Timeline snapshot={snapshot} />;
    }

    if (route.kind === "statistics") {
        return <Statistics snapshot={snapshot} />;
    }

    if (route.kind === "builds") {
        return <Builds snapshot={snapshot} live={live} now={now} building={building} onBuild={onBuild} />;
    }

    // The Book screen also says why there is nothing to show when config.yaml stops being readable while it is open.
    if (route.kind === "book") {
        return <Book snapshot={snapshot} live={live} />;
    }

    if (route.kind === "translations" && snapshot.navigation.some((item) => item.kind === "translations")) {
        return <Translations snapshot={snapshot} language={route.language} onSelect={onSelectTranslation} />;
    }

    if (route.kind === "notes" && snapshot.navigation.some((item) => item.kind === "notes")) {
        return <Notes snapshot={snapshot} now={now} note={route.note} onSelect={onSelectNote} />;
    }

    const collection = route.kind === "collection" ? snapshot.collections.find((candidate) => candidate.folder === route.folder) : undefined;

    if (collection) {
        // Keyed by folder: the filter and the order belong to one collection.
        return (
            <CollectionScreen
                key={collection.folder}
                snapshot={snapshot}
                collection={collection}
                entry={route.entry}
                onSelect={(entry) => onSelectEntry(collection.folder, entry)}
                onOpen={onOpenEntry}
            />
        );
    }

    return <Placeholder item={routeItem(snapshot.navigation, route)} />;
}

/** Shown on a live page when the server stops answering. */
export function DisconnectedBanner()
{
    const { translateParts } = useTranslator();

    return (
        <p class="banner" role="status">
            {translateParts("common.disconnected", { command: <code class="code">wk dashboard</code> })}
        </p>
    );
}
