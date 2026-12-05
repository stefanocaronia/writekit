import { BookCover, Card, CardTitle, Icon } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";

interface CoverCardProps
{
    /** The project-relative image `wk build` would use, or null. */
    cover: string | null;
    live: boolean;
    version: string;
    title: string;
    authors: string;
}

/** The cover image, whole in its frame, with its file; without one, the drawn cover and where to set one. */
export function CoverCard({ cover, live, version, title, authors }: CoverCardProps)
{
    const { translate, translateParts } = useTranslator();

    return (
        <Card>
            <CardTitle icon="preview">{translate("book.cover")}</CardTitle>
            <div class="book-cover">
                <BookCover cover={cover} live={live} version={version} title={title} author={authors} size="panel" alt={translate("book.coverAlt", { title })} />
            </div>
            {cover
                ? (
                    <span class="book-cover__path">
                        <Icon name="file" size={13} />
                        <span class="book-cover__file" dir="ltr">{cover}</span>
                    </span>
                )
                : (
                    <p class="card__footnote">
                        {translateParts("book.noCover", { key: <code class="code">cover</code>, file: <code class="code">config.yaml</code> })}
                    </p>
                )}
        </Card>
    );
}
