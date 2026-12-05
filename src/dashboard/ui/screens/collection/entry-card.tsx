import type { Collection, CollectionEntry, Issue } from "../../data/index.ts";
import { Card, Chip, EditorLink, Icon, IssueLine, StructuredData } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { entryLink } from "../../navigation/index.ts";
import { fileIssues } from "../outline/index.ts";
import { issueMessage } from "../problems/index.ts";
import { frontmatterFields, primaryAttribute } from "./entries.ts";
import { IdentityMark } from "./identity-mark.tsx";

interface EntryCardProps
{
    entry: CollectionEntry;
    collection: Collection;
    collections: Collection[];
    issues: Issue[];
}

/** Who or what the entry is: its mark, name and primary attribute, its file, its frontmatter as written and its problems. */
export function EntryCard({ entry, collection, collections, issues }: EntryCardProps)
{
    const { translate } = useTranslator();
    const attribute = primaryAttribute(entry, collection.keyField);
    const fields = frontmatterFields(entry, collection.keyField);
    const ownIssues = fileIssues(issues, entry.path);

    return (
        <Card className="entry-card" label={translate("collections.selected")}>
            <div class="entry-card__identity">
                <IdentityMark collection={collection} name={entry.key} size="large" />
                <h2 class="entry-card__name" dir="auto">{entry.key}</h2>
                {attribute && <Chip><span dir="auto">{attribute.value}</span></Chip>}
            </div>
            <div class="file-line">
                <span class="entry-card__path">
                    <Icon name="file" size={13} />
                    <span class="entry-card__file" dir="ltr">{entry.path}</span>
                </span>
                <EditorLink path={entry.path} />
            </div>
            {Object.keys(fields).length > 0 && <StructuredData data={fields} linkFor={(text) => entryLink(text, collections)} />}
            {ownIssues.length > 0 && (
                <div class="issue-lines">
                    {ownIssues.map((issue, index) => <IssueLine key={index} level={issue.level} message={issueMessage(issue)} />)}
                </div>
            )}
        </Card>
    );
}
