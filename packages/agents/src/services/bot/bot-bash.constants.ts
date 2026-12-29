const NONE = /(?!)/u;

const GREP = /^-(?:\d+|[abchHiIlLnoqrRsvwxyEFGPU]*(?:e|[ABCm]\d*)?)$|^--(?:(?:include|exclude|exclude-dir|max-count|context|color|colour)=[\s\S]*|count|ignore-case|files-with-matches|files-without-match|only-matching|line-number|fixed-strings|extended-regexp|word-regexp|invert-match|recursive|no-messages|color)$/u;

export const BOT_BASH_FLAGS = new Map<string, RegExp>([
  ['cd', NONE], ['true', NONE], ['dirname', NONE], ['type', NONE],
  ['ls', /^-[A-Za-z0-9@%,]+$|^--color(?:=\w+)?$/u],
  ['cat', /^-[benstuvAET]+$/u],
  ['head', /^-(?:\d+|[nc]\d*|q|v)$/u],
  ['tail', /^-(?:\d+|[nc][+-]?\d*|q|v|r)$/u],
  ['wc', /^-[clmwL]+$/u],
  ['pwd', /^-[LP]$/u],
  ['which', /^-[as]$/u],
  ['file', /^-[bikIhL]+$/u],
  ['stat', /^-[fLnqrsxFlt]+$/u],
  ['grep', GREP], ['egrep', GREP], ['fgrep', GREP],
  ['rg', /^-(?:\d+|[cFHiIlLnNoPsSuUvwx0]*(?:e|[ABCmgtTj]\d*)?)$|^--(?:(?:glob|iglob|type|type-not|max-count|max-depth|context|color|sort)=[\s\S]*|files|hidden|no-ignore|no-heading|heading|line-number|no-line-number|count|ignore-case|files-with-matches|files-without-match|only-matching|fixed-strings|word-regexp|multiline|smart-case|json|stats)$/u],
  ['find', /^-(?:name|iname|path|ipath|wholename|regex|iregex|type|maxdepth|mindepth|size|mtime|mmin|atime|amin|ctime|cmin|newer|not|o|a|or|and|print|print0|prune|empty|perm|user|group|quit|depth|ls|H|L|P|E|x|xdev|mount|\d+[a-zA-Z]*)$/u],
  ['jq', /^-[rcnesSajMC]+$|^--(?:arg|argjson|args|jsonargs|raw-output|raw-input|compact-output|null-input|exit-status|slurp|sort-keys|join-output|ascii-output|tab|indent)$/u],
  ['tree', /^-(?:[adfiCsDhpugFNr]+|[LIP])$|^--(?:dirsfirst|noreport|gitignore|prune)$/u],
  ['sort', /^-[bdfgiMhnRrsuVcz]*(?:[kt][\s\S]*)?$/u],
  ['uniq', /^-[cdiu]+$/u],
  ['cut', /^-(?:[dfbc][\s\S]*|s)$/u],
  ['diff', /^-(?:[aBbdeiNpqrsuwy]+|[UC]\d*)$|^--(?:brief|color(?:=\w+)?|side-by-side|stat|unified(?:=\d+)?)$/u],
  ['echo', /^/u],
  ['printf', NONE],
  ['basename', /^-[as]$/u],
  ['realpath', /^-q$/u],
  ['readlink', /^-[fn]+$/u],
  ['nl', /^-[bnsvw]\S*$/u],
  ['tr', /^-[Ccdsu]+$/u],
  ['du', /^-(?:[ahkmgsxcHLP]+|d\d*)$|^--max-depth=\d+$/u],
  ['df', /^-[abcgHhiklmnPT]+$/u],
  ['cmp', /^-[blsx]+$/u],
  ['comm', /^-[123i]+$/u],
  ['strings', /^-(?:a|n\d*|\d+)$/u],
  ['shasum', /^-(?:a\d*|b)$/u],
  ['md5', /^-[qr]+$/u],
  ['sed', /^-(?:n|nE|En)$/u],
]);

export const BOT_BASH_WRITERS = new Set(['tee', 'mkdir', 'cp', 'mv', 'touch', 'rm', 'rmdir', 'chmod']);

export const BOT_BASH_SEARCHES = new Set(['grep', 'egrep', 'fgrep', 'rg']);

export const BOT_BASH_PRINTS = new Set(['echo', 'printf']);

export const BOT_BASH_LISTS = new Set(['ls', 'find', 'tree', 'stat', 'du', 'df', 'cd', 'pwd', 'realpath', 'readlink', 'basename', 'dirname']);

export const BOT_BASH_GLOBS = new Set(['ls', 'cat', 'head', 'tail', 'wc', 'echo', 'stat', 'du']);

export const BOT_BASH_SED_PRINT = /^(?:\d+|\$)(?:,(?:\d+|\$))?p(?:;\s*(?:\d+|\$)(?:,(?:\d+|\$))?p)*$/u;

export const BOT_BASH_JQ_ASIDE = /\benv\b|\$ENV|\b(?:import|include|input_filename|modulemeta|get_search_list)\b/u;

export const BOT_BASH_OPEN = /(?:^|[\s;&|(){}'"`])open\s+(?!=)/giu;

export const BOT_BASH_OPEN_OTHER = /\b(?:agent-browser(?:[ \t]+-[^\s;&|]+(?:[ \t]+[^\s;&|-][^\s;&|]*)?)*|const|let|var)[ \t]*$/u;
