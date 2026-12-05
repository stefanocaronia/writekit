import { Card, CardTitle, Chip, EditorLink, Icon, Markdown, StructuredData } from "../../components/index.ts";
import { formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import type { Note } from "./notes-list.ts";

/** The selected note in full: its title, words and when it was edited, its file, its frontmatter and its text. */
export function NoteCard({ note, now }: { note: Note; now: Date })
{
    const { translate, language } = useTranslator();
    const frontmatter = note.frontmatter ?? {};
    const chips = (
        <div class="document-card__chips">
            <Chip>{translate("common.words", { count: note.words })}</Chip>
            <Chip icon="clock">{translate("common.edited", { when: formatRelativeTime(note.modifiedAt, now, language) })}</Chip>
        </div>
    );

    return (
        <Card className="note-card" label={translate("notes.selected")}>
            <CardTitle icon="notes" action={chips}>
                <span dir="auto">{note.title}</span>
            </CardTitle>
            <div class="file-line">
                <span class="note-card__path">
                    <Icon name="file" size={13} />
                    <span class="note-card__file" dir="ltr">{note.path}</span>
                </span>
                <EditorLink path={note.path} />
            </div>
            {Object.keys(frontmatter).length > 0 && <StructuredData data={frontmatter} />}
            <Markdown source={note.body} title={[note.title]} empty={translate("common.nothingWritten")} />
        </Card>
    );
}
