import { createContext } from "preact";
import { useContext } from "preact/hooks";
import { createTranslator, type Translator } from "./translator.ts";

/** The translator of the current language; without a provider, a translator with no texts that shows the keys. */
export const TranslatorContext = createContext<Translator>(createTranslator("en", {}));

export function useTranslator(): Translator
{
    return useContext(TranslatorContext);
}
