import type { ProjectSnapshot } from "../../data/index.ts";
import { Button, Chip, Cover, StatusPill } from "../../components/index.ts";
import { joinNames, languageName, projectTitle, projectTypeIcon, projectTypeLabel } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";

interface OverviewHeaderProps
{
    snapshot: ProjectSnapshot;
    live: boolean;
    building: boolean;
    onBuild: () => void;
}

/** Cover, chips, title and authors on the left; on the right whether the page is live, and "Build all" when it is. */
export function OverviewHeader({ snapshot, live, building, onBuild }: OverviewHeaderProps)
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const { project } = snapshot;
    const title = projectTitle(project, translator);
    const authors = joinNames(project.authors, language);
    const projectLanguage = languageName(project.language, language);

    return (
        <header class="overview__header">
            <div class="overview__identity">
                <Cover size="large" title={title} author={authors} />
                <div class="overview__titles">
                    <div class="overview__chips">
                        <Chip icon={projectTypeIcon(project)}>{projectTypeLabel(project, translator)}</Chip>
                        {projectLanguage && <Chip icon="language">{projectLanguage}</Chip>}
                        <Chip>{translate("overview.theme", { theme: project.theme })}</Chip>
                        {project.printPreset !== null && <Chip>{translate("overview.preset", { preset: project.printPreset })}</Chip>}
                    </div>
                    <h1 class="overview__title">{title}</h1>
                    {project.subtitle && <span class="overview__subtitle">{project.subtitle}</span>}
                    {authors && <span class="overview__authors">{translate("overview.by", { authors })}</span>}
                </div>
            </div>
            <div class="overview__actions">
                <StatusPill live={live} generatedAt={snapshot.generatedAt} />
                {live && (
                    <Button variant="primary" icon="play" disabled={building} onClick={onBuild}>
                        {translate(building ? "overview.building" : "overview.buildAll")}
                    </Button>
                )}
            </div>
        </header>
    );
}
