import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Issue, ProjectSnapshot } from "../../data/index.ts";
import { Button, Card, CardTitle, Icon, IconChip, StatCard } from "../../components/index.ts";
import { formatNumber, formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { areaLabel, areasWithIssues, areasWithoutIssues, checkedAreas } from "./areas.ts";
import { filterIssues, noFilter, toggleArea, type IssueFilter } from "./filter.ts";
import { affectedFileCount, errorsFirst, issuesAsText } from "./issues.ts";
import { IssueRow } from "./issue-row.tsx";
import { AreaBars } from "./area-bars.tsx";

interface ProblemsProps
{
    snapshot: ProjectSnapshot;
    live: boolean;
    now: Date;
    onRefresh: () => void;
}

const COPY_FEEDBACK_MILLISECONDS = 2000;

/** Everything `wk check` reported, with filters by level and area and a hint for each issue. */
export function Problems({ snapshot, live, now, onRefresh }: ProblemsProps)
{
    const { translate, language } = useTranslator();
    const { check } = snapshot;
    const issues = errorsFirst(check.issues);
    const [filter, setFilter] = useState<IssueFilter>(noFilter);
    const visible = filterIssues(issues, filter);

    return (
        <div class="screen problems">
            <header class="screen-header">
                <div class="screen-header__titles">
                    <span class="screen-header__kicker">{translate("problems.kicker", { when: formatRelativeTime(snapshot.generatedAt, now, language) })}</span>
                    <div class="screen-header__title-row">
                        <IconChip icon="problems" tone="warning" size="large" />
                        <h1 class="screen-title">{translate("navigation.problems")}</h1>
                    </div>
                </div>
                <div class="screen-header__actions">
                    <CopyButton issues={visible} />
                    {live && <Button variant="primary" icon="play" onClick={onRefresh}>{translate("problems.checkAgain")}</Button>}
                </div>
            </header>
            <ProblemsSummary issues={issues} errors={check.errors} warnings={check.warnings} />
            {issues.length === 0
                ? <NoProblems />
                : (
                    <div class="problems__columns">
                        <Card label={translate("problems.issues")} className="problems__issues">
                            <IssueFilters issues={issues} filter={filter} onChange={setFilter} />
                            <span class="problems__showing" aria-live="polite">{translate("problems.showing", { shown: visible.length, total: issues.length })}</span>
                            <div class="problems__list">
                                {visible.map((issue, index) => <IssueRow key={`${issue.code}-${issue.file ?? ""}-${index}`} issue={issue} />)}
                                {visible.length === 0 && <p class="problems__no-match">{translate("problems.noMatch")}</p>}
                            </div>
                        </Card>
                        <div class="problems__side">
                            <AreaBars issues={issues} />
                            <CleanAreas issues={issues} />
                        </div>
                    </div>
                )}
        </div>
    );
}

function ProblemsSummary({ issues, errors, warnings }: { issues: Issue[]; errors: number; warnings: number })
{
    const { translate, language } = useTranslator();
    const clean = areasWithoutIssues(issues).length;
    const reporting = checkedAreas.length - clean;

    return (
        <section class="stat-grid" aria-label={translate("problems.summary")}>
            <StatCard
                label={translate("problems.errors")}
                icon="error"
                tone="error"
                value={formatNumber(errors, language)}
                valueTone={errors > 0 ? "error" : "plain"}
                note={translate("problems.errorsNote")}
            />
            <StatCard
                label={translate("problems.warnings")}
                icon="problems"
                tone="warning"
                value={formatNumber(warnings, language)}
                valueTone="warning"
                note={translate("problems.warningsNote")}
            />
            <StatCard
                label={translate("problems.filesAffected")}
                icon="file"
                value={formatNumber(affectedFileCount(issues), language)}
                note={translate(issues.length > 0 ? "problems.filesNote" : "problems.filesClean")}
            />
            <StatCard
                label={translate("problems.cleanAreas")}
                icon="ok"
                tone="ok"
                value={formatNumber(clean, language)}
                valueTone="ok"
                unit={translate("problems.ofAreas", { total: checkedAreas.length })}
                note={reporting > 0 ? translate("problems.areasReporting", { count: reporting }) : translate("problems.allClean")}
            />
        </section>
    );
}

function IssueFilters({ issues, filter, onChange }: { issues: Issue[]; filter: IssueFilter; onChange: (filter: IssueFilter) => void })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const levels: { level: IssueFilter["level"]; label: string; icon?: string }[] = [
        { level: "all", label: translate("problems.all") },
        { level: "error", label: translate("problems.errors"), icon: "error" },
        { level: "warning", label: translate("problems.warnings"), icon: "problems" },
    ];

    return (
        <>
            <div class="filter-group" role="group" aria-label={translate("problems.filterByLevel")}>
                {levels.map((option) => (
                    <FilterPill
                        key={option.level}
                        icon={option.icon}
                        pressed={filter.level === option.level}
                        onClick={() => onChange({ ...filter, level: option.level })}
                    >
                        {option.label} {formatNumber(option.level === "all" ? issues.length : issues.filter((issue) => issue.level === option.level).length, language)}
                    </FilterPill>
                ))}
            </div>
            <div class="filter-group" role="group" aria-label={translate("problems.filterByArea")}>
                {areasWithIssues(issues).map((info) => (
                    <FilterPill
                        key={info.area}
                        icon={info.icon}
                        small
                        pressed={filter.area === info.area}
                        onClick={() => onChange(toggleArea(filter, info.area))}
                    >
                        {areaLabel(info.area, translator)} {formatNumber(info.count, language)}
                    </FilterPill>
                ))}
            </div>
        </>
    );
}

interface FilterPillProps
{
    icon?: string;
    small?: boolean;
    pressed: boolean;
    onClick: () => void;
    children: ComponentChildren;
}

function FilterPill({ icon, small = false, pressed, onClick, children }: FilterPillProps)
{
    return (
        <button type="button" class={`filter-pill${small ? " filter-pill--small" : ""}`} aria-pressed={pressed ? "true" : "false"} onClick={onClick}>
            {icon && <Icon name={icon} size={14} />}
            {children}
        </button>
    );
}

type CopyState = "idle" | "copied" | "failed";

const COPY_LABELS: Record<CopyState, string> = {
    idle: "problems.copy",
    copied: "problems.copied",
    failed: "problems.copyFailed",
};

/** Copies the visible issues as the check prints them; the label says "Copied" for two seconds. */
function CopyButton({ issues }: { issues: Issue[] })
{
    const { translate } = useTranslator();
    const [state, setState] = useState<CopyState>("idle");

    useEffect(() => {
        if (state === "idle") {
            return;
        }

        const timer = setTimeout(() => setState("idle"), COPY_FEEDBACK_MILLISECONDS);
        return () => clearTimeout(timer);
    }, [state]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(issuesAsText(issues));
            setState("copied");
        } catch {
            setState("failed");
        }
    };

    return <Button icon="copy" onClick={copy}>{translate(COPY_LABELS[state])}</Button>;
}

function CleanAreas({ issues }: { issues: Issue[] })
{
    const translator = useTranslator();
    const { translate } = translator;
    const clean = areasWithoutIssues(issues);

    return (
        <Card>
            <CardTitle icon="ok">{translate("problems.cleanAreas")}</CardTitle>
            {clean.length > 0
                ? (
                    <ul class="clean-areas">
                        {clean.map((info) => (
                            <li key={info.area} class="clean-areas__item">
                                <Icon name="ok" size={14} className="clean-areas__icon" />
                                {areaLabel(info.area, translator)}
                            </li>
                        ))}
                    </ul>
                )
                : <p class="card__quiet">{translate("problems.everyAreaReports")}</p>}
            <span class="card__footnote">{translate("problems.footnote")}</span>
        </Card>
    );
}

function NoProblems()
{
    const { translateParts } = useTranslator();

    return (
        <Card className="problems__empty">
            <IconChip icon="ok" tone="ok" size="large" />
            <p class="problems__empty-text">
                {translateParts("problems.noProblems", { command: <code class="code">wk check</code> })}
            </p>
        </Card>
    );
}
