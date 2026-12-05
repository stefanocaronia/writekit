import { editorLink } from "../data/index.ts";
import { useTranslator } from "../i18n/index.ts";
import { Icon } from "./icon.tsx";

interface EditorLinkProps
{
    /** The project-relative file, e.g. `manuscript/01-arrival.md`. */
    path: string;
    /** The line to open at, when known. */
    line?: number;
}

/** "Open in editor" for a project file on the live page; nothing on the static copy or when the editor is `none`. */
export function EditorLink({ path, line }: EditorLinkProps)
{
    const { translate } = useTranslator();
    const href = editorLink(path, line);

    if (!href) {
        return null;
    }

    return (
        <a class="editor-link" href={href} aria-label={translate("common.openInEditorFile", { file: path })}>
            <Icon name="open" size={13} />
            {translate("common.openInEditor")}
        </a>
    );
}
