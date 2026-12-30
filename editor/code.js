// Reading what is typed: its colours, and the first thing in it that would spoil the page.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** The text cut into [kind, piece]; the pieces put together are the text again. */
export function pieces(text) {
  const out = [], put = (kind, s) => { if (s) out.push([kind, s]); };
  let i = 0;
  while (i < text.length) {
    if (text.startsWith('<!--', i)) { const e = text.indexOf('-->', i + 4), to = e < 0 ? text.length : e + 3; put('note', text.slice(i, to)); i = to; continue; }
    const tag = /^<(\/?)(!?[a-z][\w-]*)/i.exec(text.slice(i, i + 60));
    if (!tag) { const e = text.indexOf('<', i + 1), to = e < 0 ? text.length : e; put('text', text.slice(i, to)); i = to; continue; }
    put('mark', '<' + tag[1]); put('tag', tag[2]); i += tag[0].length;
    for (let m; i < text.length && (m = /^(?:(\s+)|("[^"<>]*"|'[^'<>]*')|([^\s"'<>=/]+)|([=/"']))/.exec(text.slice(i))); i += m[0].length) put(m[1] ? 'text' : m[2] ? 'word' : m[3] ? 'name' : 'mark', m[0]);
    if (text[i] === '>') { put('mark', '>'); i++; } else continue;
    const raw = !tag[1] && /^(style|script)$/i.exec(tag[2]);
    if (raw) { const at = text.slice(i).search(new RegExp('</' + raw[1], 'i')), to = at < 0 ? text.length : i + at; inner(text.slice(i, to), raw[1].toLowerCase(), put); i = to; }
  }
  return out;
}
function inner(text, lang, put) {
  const parts = lang === 'style'
    ? /(\/\*[\s\S]*?(?:\*\/|$))|("[^"\n]*"|'[^'\n]*'|#[\da-f]{3,8}\b|-?\d[\d.]*(?:[a-z]+|%)?)|([\w-]+(?=\s*:))/gi
    : /(\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`|\b\d[\d.]*\b)|\b(const|let|var|function|return|if|else|for|of|in|while|new|true|false|null|async|await|import|from|export|class|this)\b/g;
  let last = 0;
  for (const m of text.matchAll(parts)) { put('text', text.slice(last, m.index)); put(m[1] ? 'note' : m[2] ? 'word' : 'name', m[0]); last = m.index + m[0].length; }
  put('text', text.slice(last));
}

/** One block a line, so that a line that goes round keeps one number. */
export function painted(text) {
  const lines = [''];
  for (const [kind, s] of pieces(text)) s.split('\n').forEach((part, i) => { if (i) lines.push(''); if (part) lines[lines.length - 1] += kind === 'text' ? esc(part) : `<i class="${kind}">${esc(part)}</i>`; });
  return lines.map(l => `<div>${l}\n</div>`).join('');
}

/** The first thing wrong, as { line, say }, or null. Only what is certain: a quote, a > or a closing tag that is missing. */
export function wrong(text) {
  const line = at => text.slice(0, at).split('\n').length, open = [];
  let i = 0;
  while ((i = text.indexOf('<', i)) >= 0) {
    if (text.startsWith('<!--', i)) { const e = text.indexOf('-->', i + 4); if (e < 0) return { line: line(i), say: 'الملاحظة تنقصها --> في آخرها' }; i = e + 3; continue; }
    const tag = /^<(\/?)(!?[a-z][\w-]*)/i.exec(text.slice(i, i + 60));
    if (!tag) { i++; continue; }
    let at = i + tag[0].length, quote = '';
    for (; at < text.length; at++) { const c = text[at]; if (quote ? c === '<' || c === '\n' : c === '<') break; if (quote) { if (c === quote) quote = ''; } else if (c === '"' || c === "'") quote = c; else if (c === '>') break; }
    const name = tag[2].toLowerCase();
    if (quote) return { line: line(i), say: `علامة ${quote} ناقصة` };
    if (text[at] !== '>') return { line: line(i), say: `تنقصه > بعد ${tag[1]}${name}` };
    if (tag[1]) {
      const was = open.findLastIndex(o => o.name === name);
      if (was < 0) return { line: line(i), say: `سكّرت ${name} وما فتحته` };
      const left = open.slice(was + 1).find(o => !['html', 'head', 'body'].includes(o.name));
      if (left) return { line: left.line, say: `ما سكّرت ${left.name}` };
      open.length = was;
    } else if (!VOID.has(name) && name[0] !== '!' && text[at - 1] !== '/') {
      open.push({ name, line: line(i) });
      if (name === 'style' || name === 'script') { const e = text.slice(at).search(new RegExp('</' + name, 'i')); if (e < 0) return { line: line(i), say: `ما سكّرت ${name}` }; i = at + e; continue; }
    }
    i = at + 1;
  }
  const left = open.find(o => !['html', 'head', 'body'].includes(o.name));
  return left ? { line: left.line, say: `ما سكّرت ${left.name}` } : null;
}

/** The iPhone's keyboard turns straight quotes into curly ones and two dashes into one long: put back, since code wants them straight. */
export const straight = s => s.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/—/g, '--');
