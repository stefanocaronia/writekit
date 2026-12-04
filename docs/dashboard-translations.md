# Dashboard translations

The dashboard (the page writekit makes about your project) speaks the same languages writekit supports for books. Every word it shows comes from a translation file, one per language. You can improve a translation or add a new language without touching any code: you only edit a text file.

## Where the files are

There are two places, and you can use either.

- **In writekit itself**, for everyone: `src/dashboard/locales/<code>.json`, for example `src/dashboard/locales/it.json` for Italian. Change these to fix a translation for all writekit users, and send the change as a pull request.
- **In your own project**, for you only: a folder `locales/` in the project folder, with a file `dashboard.<code>.json`, for example `locales/dashboard.it.json`. Your file does not have to repeat everything: put in it only the texts you want to change. Everything else still comes from writekit.

A file in your project for a language writekit does not ship (say `locales/dashboard.eo.json` for Esperanto) adds that language to the dashboard's language menu.

`<code>` is the language's short code: `en`, `it`, `fr`, `de`, `es`, `pt`, `ru`, `ar`, `hi`, `zh`, `ko`, `ja`, `nl`, `pl`, `tr`, `sv`, `el`, or any other standard code (`eo`, `ca`, `pt-BR`…).

## The file format

The files use the common i18next JSON format, which translation tools such as Weblate and Crowdin read as is. A file is a set of texts, grouped by the part of the dashboard they belong to:

```json
{
  "overview": {
    "buildAll": "Genera tutto",
    "chart": {
      "title": "Lunghezza dei capitoli"
    }
  }
}
```

The names on the left (`overview`, `buildAll`, `chart`, `title`) are keys: never change them, only the text on the right. Keep the quotes, the colons and the commas exactly as they are; save the file as UTF-8. `en.json` holds every key with its English text: it is the reference to translate from.

### Placeholders

Words between double braces are filled in by the dashboard: `"of {{count}} outlined"` becomes "of 8 outlined". Keep each `{{placeholder}}` exactly as written, untranslated; you can move it anywhere in the sentence. Numbers are written the way your language writes them (`17.400` in Italian).

Also keep as they are: commands (`wk check`, `wk build`), the names of settings in `config.yaml` (`draft: 1`, `print_preset`), and file names (`NN-slug.md`, `config.yaml`).

### Plurals

A text that depends on a number has one version per plural form of the language, marked by the end of its key:

```json
"behind_one": "indietro di {{count}} capitolo",
"behind_many": "indietro di {{count}} di capitoli",
"behind_other": "indietro di {{count}} capitoli"
```

The forms are `_zero`, `_one`, `_two`, `_few`, `_many` and `_other`, and each language uses only some of them: English `_one` and `_other`; Italian, French, Spanish and Portuguese also `_many` (for very large numbers); Russian and Polish `_one`, `_few`, `_many`, `_other`; Arabic all six; Chinese, Japanese and Korean only `_other`. Write exactly the forms your language uses. In a form other than `_other` you may write the number as a word and leave `{{count}}` out ("one chapter", the Arabic dual).

### What happens when a text is missing

If a key is missing in a language, the dashboard shows the English text; if English does not have it either, it shows the key itself. So a half-finished file never breaks the page, and a file in your project that does not parse is skipped with a warning in the terminal.

## Collections and project types from a plugin

The builtin collections (characters, locations, arguments, concepts, contributors) and project types are translated in the files. A plugin type brings its own folders: the dashboard shows the label of the plugin's definition, unless a translation has the folder's key. To translate a plugin folder named `spells`, add to your file:

```json
{
  "collection": {
    "spells": "Incantesimi"
  },
  "collectionUnit": {
    "spells_one": "incantesimo",
    "spells_other": "incantesimi"
  }
}
```

`collection.<folder>` is the name in menus and titles; `collectionUnit.<folder>` the word after a number ("3 incantesimi"). A plugin project type is translated the same way with `projectType.<type>`.

## Seeing a language

The dashboard opens in the language you picked last in its menu (bottom of the left column); the first time, in your browser's language, or the project's, or English. To preview a language without changing your choice, add `?lang=` and the code to the page's address, for example `dashboard.html?lang=ar`: it wins over the saved choice for as long as it is in the address.

## Checking a file

For the files in writekit, run `npm test`: a test checks that every file is valid JSON, indented with two spaces, uses only keys that exist in `en.json` in the same order, keeps the placeholders of English, and has exactly the plural forms of its language. The message of a failure names the file and the key.

For a file in your project, build the dashboard: a file that is not valid JSON is skipped with a warning naming it. Any JSON validator (or your editor) can also point at the mistake.
