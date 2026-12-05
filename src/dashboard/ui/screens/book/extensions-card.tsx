import type { BookExtension } from "../../data/index.ts";
import { Card, CardTitle, Icon } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { extensionGroups, type ExtensionGroup } from "./details.ts";
import { SourceTag } from "./extension-chip.tsx";

/** The types, formats, presets and themes available, by kind: the project's and the packages' first, the builtin ones folded away. */
export function ExtensionsCard({ plugins }: { plugins: BookExtension[] })
{
    const { translate } = useTranslator();
    const groups = extensionGroups(plugins);

    if (groups.length === 0) {
        return null;
    }

    return (
        <Card>
            <CardTitle icon="builds">{translate("book.extensions")}</CardTitle>
            {groups.map((group) => <ExtensionKind key={group.kind} group={group} />)}
            <p class="card__footnote">{translate("book.extensionsHint")}</p>
        </Card>
    );
}

function ExtensionKind({ group }: { group: ExtensionGroup })
{
    const { translate } = useTranslator();

    return (
        <div class="extension-kind">
            <h3 class="card__section">{translate(`book.kinds.${group.kind}`)}</h3>
            {group.shown.length > 0 && <ExtensionRows extensions={group.shown} />}
            {group.builtin.length > 0 && (
                <details class="extension-kind__builtin">
                    <summary class="extension-kind__summary">
                        <Icon name="folder" size={14} />
                        {translate("book.builtIn", { count: group.builtin.length })}
                    </summary>
                    <ExtensionRows extensions={group.builtin} />
                </details>
            )}
        </div>
    );
}

function ExtensionRows({ extensions }: { extensions: BookExtension[] })
{
    const { translate } = useTranslator();

    return (
        <ul class="extension-list">
            {extensions.map((extension) => (
                <li class={`extension-row${extension.active ? " extension-row--active" : ""}`} key={`${extension.source}-${extension.name}`}>
                    <span class="extension-row__name" dir="ltr">{extension.name}</span>
                    <SourceTag source={extension.source} />
                    {extension.active && (
                        <span class="extension-row__in-use">
                            <Icon name="ok" size={14} />
                            {translate("book.inUse")}
                        </span>
                    )}
                </li>
            ))}
        </ul>
    );
}
