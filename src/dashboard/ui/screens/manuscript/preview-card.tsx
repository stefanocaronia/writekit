import { useEffect, useState } from "preact/hooks";
import { subscribeToPreview, type BuildOutput } from "../../data/index.ts";
import { Card, Icon, IconChip } from "../../components/index.ts";
import { formatClock, formatFileSize, formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { buildStatus, formatLabel } from "../overview/index.ts";
import { BOOK_VIEW, bookFrameSource, currentView, htmlOutput, outputAddress, outputFileName, outputViews, staleLine } from "./preview.ts";

interface PreviewCardProps
{
    builds: BuildOutput[];
    live: boolean;
    /** When the snapshot was taken: the time of the preview until it changes. */
    generatedAt: string;
    now: Date;
    /** The selected chapter's anchor in the book. */
    anchor: string | undefined;
    /** The chosen view: the book, or a build output's path. */
    view: string;
    onViewChange: (view: string) => void;
}

/** The live preview version and when it last changed. */
interface PreviewState
{
    version: number | null;
    updatedAt: string;
}

// Until the server says which version it has, the frame asks for this one.
const UNKNOWN_VERSION = 0;
const PDF_FORMAT = "pdf";

/** The book at the selected chapter, or one of the build outputs, with a switch between them. */
export function PreviewCard({ builds, live, generatedAt, now, anchor, view, onViewChange }: PreviewCardProps)
{
    const { translate, language } = useTranslator();
    const preview = usePreviewVersion(live, generatedAt);
    const shown = currentView(view, builds);
    const output = outputViews(builds).find((candidate) => candidate.path === shown);

    return (
        <Card className="manuscript__preview preview-card">
            <div class="preview-card__toolbar">
                <h2 class="card__title">
                    <Icon name="preview" className="card__title-icon" />
                    {translate("manuscript.preview")}
                </h2>
                <div class="segmented" role="group" aria-label={translate("manuscript.views")}>
                    <ViewButton pressed={shown === BOOK_VIEW} onClick={() => onViewChange(BOOK_VIEW)}>{translate("manuscript.book")}</ViewButton>
                    {outputViews(builds).map((candidate) => (
                        <ViewButton key={candidate.path} pressed={shown === candidate.path} onClick={() => onViewChange(candidate.path)}>
                            {formatLabel(candidate.format)}
                        </ViewButton>
                    ))}
                </div>
                {live && shown === BOOK_VIEW && (
                    <span class="preview-card__updated">
                        <Icon name="ok" size={14} />
                        {translate("manuscript.updated", { time: formatClock(preview.updatedAt, language) })}
                    </span>
                )}
            </div>
            {output
                ? <OutputView output={output} live={live} now={now} />
                : <BookView builds={builds} live={live} version={preview.version ?? UNKNOWN_VERSION} anchor={anchor} />}
        </Card>
    );
}

function ViewButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string })
{
    return (
        <button type="button" class="segmented__button" aria-pressed={pressed ? "true" : "false"} onClick={onClick}>
            {children}
        </button>
    );
}

interface BookViewProps
{
    builds: BuildOutput[];
    live: boolean;
    version: number;
    anchor: string | undefined;
}

/** The live preview, or in the static copy the last HTML build with how old it is; a way to build one when there is none. */
function BookView({ builds, live, version, anchor }: BookViewProps)
{
    const translator = useTranslator();
    const { translate } = translator;
    const source = bookFrameSource({ live, version, builds, anchor });
    const html = htmlOutput(builds);
    const stale = !live && html ? staleLine(html, translator) : null;

    if (source === null) {
        return (
            <div class="preview-well preview-well--empty">
                <p class="card__quiet">{translate("manuscript.noHtml")}</p>
                <code class="code">wk build html</code>
            </div>
        );
    }

    return (
        <>
            {stale && <StaleLine text={stale} />}
            <div class="preview-well">
                <iframe class="preview-frame" title={translate("manuscript.bookFrame")} sandbox="" loading="lazy" src={source} />
            </div>
        </>
    );
}

/** A PDF in a frame; any other output as a panel with its facts and a link to the file. */
function OutputView({ output, live, now }: { output: BuildOutput; live: boolean; now: Date })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const name = outputFileName(output);
    const address = outputAddress(output, live);
    const stale = staleLine(output, translator);

    if (output.format === PDF_FORMAT) {
        // No sandbox: browsers refuse to show a PDF in a sandboxed frame.
        return (
            <>
                {stale && <StaleLine text={stale} />}
                <div class="preview-well">
                    <iframe class="preview-frame" title={translate("manuscript.fileFrame", { file: name })} loading="lazy" src={address} />
                </div>
            </>
        );
    }

    const status = buildStatus(output, translator);

    return (
        <div class="preview-well preview-well--file">
            <div class="output-panel">
                <IconChip icon="file" size="large" />
                <div class="output-panel__text">
                    <span class="output-panel__name" dir="auto">{name}</span>
                    <span class="output-panel__facts">
                        {formatFileSize(output.sizeBytes, translator)}
                        {" · "}
                        {translate("manuscript.built", { when: formatRelativeTime(output.builtAt, now, language) })}
                    </span>
                    <span class={`output-panel__status tone-text--${status.tone}`}>
                        <Icon name={status.icon} size={14} />
                        {status.label}
                    </span>
                    <a class="card__link output-panel__link" href={address} download={name}>
                        <Icon name="open" size={14} />
                        {translate("manuscript.openFile")}
                    </a>
                </div>
            </div>
        </div>
    );
}

function StaleLine({ text }: { text: string })
{
    return (
        <p class="preview-card__stale">
            <Icon name="clock" size={14} />
            {text}
        </p>
    );
}

/** The server's preview version on a live page, and when it last went up; the snapshot's time until then. */
function usePreviewVersion(live: boolean, generatedAt: string): PreviewState
{
    const [state, setState] = useState<PreviewState>({ version: null, updatedAt: generatedAt });

    useEffect(() => {
        if (!live) {
            return;
        }

        return subscribeToPreview((version) => setState((current) => {
            if (current.version !== null && version <= current.version) {
                return current;
            }

            // The first version only says what the server has; a later one means the book changed now.
            return { version, updatedAt: current.version === null ? current.updatedAt : new Date().toISOString() };
        }));
    }, [live]);

    return state;
}
