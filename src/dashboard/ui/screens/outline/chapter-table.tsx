import { useRef } from "preact/hooks";
import type { ChapterEntry, Issue } from "../../data/index.ts";
import { Avatar, AvatarGroup, Card, CardTitle, Chip, Icon, LevelBadge } from "../../components/index.ts";
import { formatNumber, joinNames } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { fileIssues, manuscriptChapter, strongestLevel, tableLayout, type OutlineColumns, type OutlineRow } from "./chapters.ts";

interface ChapterTableProps
{
    rows: OutlineRow[];
    columns: OutlineColumns;
    chapters: ChapterEntry[];
    issues: Issue[];
    /** The path of the selected outline chapter. */
    selected: string;
    onSelect: (path: string) => void;
}

/** One row per outline chapter; a row selects its chapter, the arrow keys move the selection. */
export function ChapterTable({ rows, columns, chapters, issues, selected, onSelect }: ChapterTableProps)
{
    const { translate } = useTranslator();
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);
    const layout = tableLayout(columns);
    const grid = { gridTemplateColumns: layout.template };

    const move = (event: KeyboardEvent, position: number) => {
        const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
        const next = rows[position + step];

        if (step === 0 || !next) {
            return;
        }

        event.preventDefault();
        onSelect(next.entry.path);
        buttons.current[position + step]?.focus();
    };

    return (
        <Card className="outline__chapters">
            <CardTitle icon="outline">{translate("outline.chapters")}</CardTitle>
            <div class="chapter-table">
                <div class="chapter-table__inner" style={{ minWidth: `${layout.minWidth}px` }}>
                    <div class="chapter-table__head" style={grid}>
                        <span class="chapter-table__number">{translate("outline.columns.number")}</span>
                        <span>{translate("outline.columns.title")}</span>
                        {columns.pov && <span>{translate("outline.columns.pov")}</span>}
                        {columns.characters && <span>{translate("outline.columns.characters")}</span>}
                        {columns.location && <span>{translate("outline.columns.location")}</span>}
                        <span>{translate("outline.columns.state")}</span>
                    </div>
                    {rows.map((row, position) => (
                        <button
                            type="button"
                            key={row.entry.path}
                            ref={(element) => {
                                buttons.current[position] = element;
                            }}
                            class="chapter-table__row"
                            style={grid}
                            aria-pressed={row.entry.path === selected ? "true" : "false"}
                            onClick={() => onSelect(row.entry.path)}
                            onKeyDown={(event) => move(event, position)}
                        >
                            <ChapterCells row={row} columns={columns} chapters={chapters} issues={issues} />
                        </button>
                    ))}
                </div>
            </div>
        </Card>
    );
}

interface ChapterCellsProps
{
    row: OutlineRow;
    columns: OutlineColumns;
    chapters: ChapterEntry[];
    issues: Issue[];
}

function ChapterCells({ row, columns, chapters, issues }: ChapterCellsProps)
{
    const { translate, language } = useTranslator();
    const { entry } = row;
    const manuscript = entry.written ? manuscriptChapter(chapters, entry.chapter) : undefined;
    const level = strongestLevel(fileIssues(issues, entry.path));

    return (
        <>
            <span class="chapter-table__number">{formatNumber(entry.chapter, language)}</span>
            <span class="chapter-table__title" dir="auto">{entry.title}</span>
            {columns.pov && (
                <span class="chapter-table__person">
                    {row.pov && <Avatar name={row.pov} />}
                    <span class="chapter-table__name" dir="auto">{row.pov}</span>
                </span>
            )}
            {columns.characters && (
                <span class="chapter-table__cast">
                    {row.characters.length > 0 && (
                        <AvatarGroup names={row.characters} label={translate("outline.charactersLabel", { names: joinNames(row.characters, language) })} />
                    )}
                </span>
            )}
            {columns.location && (
                <span class="chapter-table__place">
                    {row.location && <Icon name="locations" size={14} className="chapter-table__place-icon" />}
                    <span class="chapter-table__name" dir="auto">{row.location}</span>
                </span>
            )}
            <span class="chapter-table__state">
                {entry.written
                    ? <Chip tone="ok" icon="ok">{translate("outline.writtenWords", { words: manuscript?.words ?? 0 })}</Chip>
                    : <Chip>{translate("outline.toWrite")}</Chip>}
                {level && <LevelBadge level={level} />}
            </span>
        </>
    );
}
