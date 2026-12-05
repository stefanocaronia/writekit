import { Button } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";

interface BuildAllButtonProps
{
    building: boolean;
    onBuild: () => void;
}

/** "Build all", which asks the server to build every format; "Building…" and disabled until the new snapshot arrives. */
export function BuildAllButton({ building, onBuild }: BuildAllButtonProps)
{
    const { translate } = useTranslator();

    return (
        <Button variant="primary" icon="play" disabled={building} onClick={onBuild}>
            {translate(building ? "overview.building" : "overview.buildAll")}
        </Button>
    );
}
