import type { NavigationItem, ProjectSnapshot } from "../data/index.ts";
import { BookCover, CountBadge, Icon } from "../components/index.ts";
import { formatClock, formatDateTime, formatNumber, languageName, projectTitle, projectTypeIcon, projectTypeLabel } from "../format/index.ts";
import { useTranslator, type LanguageOption } from "../i18n/index.ts";
import { navigationGroups } from "./groups.ts";
import { navigationLabel } from "./labels.ts";
import { LanguagePicker } from "./language-picker.tsx";
import { routeHref, routeItem, type Route } from "./routes.ts";

interface SidebarProps
{
    snapshot: ProjectSnapshot;
    route: Route;
    live: boolean;
    /** The languages of the picker; no picker when there is only one. */
    languages?: LanguageOption[];
    onLanguageChange?: (language: string) => void;
}

/** The dark column: brand, project card, the project's sections by group, whether the page is live, and the language. */
export function Sidebar({ snapshot, route, live, languages = [], onLanguageChange }: SidebarProps)
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const { project } = snapshot;
    const current = routeItem(snapshot.navigation, route);
    const details = [projectTypeLabel(project, translator), languageName(project.language, language)].filter((part) => part.length > 0).join(" · ");
    const status = live
        ? translate("common.live", { time: formatClock(snapshot.generatedAt, language) })
        : translate("common.snapshot", { date: formatDateTime(snapshot.generatedAt, language) });

    return (
        <nav class="sidebar" aria-label={translate("navigation.label")}>
            <div class="sidebar__brand">
                <span aria-hidden="true" class="sidebar__logo">wk</span>
                <span class="sidebar__name">writekit</span>
                <span class="sidebar__version">{snapshot.writekitVersion}</span>
            </div>
            <div class="sidebar__project">
                <BookCover size="small" cover={snapshot.book?.cover} live={live} version={snapshot.generatedAt} title={projectTitle(project, translator)} />
                <div class="sidebar__project-text">
                    <span class="sidebar__project-title">{projectTitle(project, translator)}</span>
                    <span class="sidebar__project-type">
                        <Icon name={projectTypeIcon(project)} size={13} />
                        {details}
                    </span>
                </div>
            </div>
            {navigationGroups(snapshot.navigation).map((group) => (
                <div class="sidebar__group" key={group.id}>
                    <span class="sidebar__group-label">{translate(`navigation.groups.${group.id}`)}</span>
                    {group.items.map((item) => <SidebarLink key={item.id} item={item} current={item === current} />)}
                </div>
            ))}
            <div class="sidebar__footer">
                <span class="sidebar__status">
                    {live && <span aria-hidden="true" class="sidebar__live-dot" />}
                    {status}
                </span>
                {languages.length > 1 && onLanguageChange && <LanguagePicker languages={languages} language={language} onChange={onLanguageChange} />}
            </div>
        </nav>
    );
}

function SidebarLink({ item, current }: { item: NavigationItem; current: boolean })
{
    const translator = useTranslator();

    return (
        <a class="sidebar__link" href={routeHref(item)} aria-current={current ? "page" : undefined}>
            <Icon name={item.icon} className="sidebar__link-icon" />
            <span class="sidebar__link-label">{navigationLabel(item, translator)}</span>
            <SidebarCount item={item} />
        </a>
    );
}

function SidebarCount({ item }: { item: NavigationItem })
{
    const { language } = useTranslator();

    if (item.count === undefined) {
        return null;
    }

    if (item.kind === "problems") {
        return item.count > 0 ? <CountBadge count={item.count} /> : null;
    }

    return <span class="sidebar__count">{formatNumber(item.count, language)}</span>;
}
