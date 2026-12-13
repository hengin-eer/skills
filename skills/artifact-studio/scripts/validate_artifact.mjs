#!/usr/bin/env node
// artifact-studio: 単一ファイル HTML アーティファクトの品質検証（依存パッケージなし / Node 20+）
//
//   node validate_artifact.mjs <file.html>... [--publish] [--strict] [--template] [--json] [--markdown]
//
//   --publish   公開前チェックを追加（秘密情報 = ERROR、公開メタデータ必須）
//   --strict    WARN も失敗扱いにする
//   --template  {{PLACEHOLDER}} の残りを許可する（テンプレート自体の検証用）
//   --json      結果を JSON で出力する
//   --markdown  GitHub PR / Commit コメント向け Markdown 表＋折りたたみを出力する
//
// 終了コード: 0 = 合格 / 1 = 不合格 / 2 = 使い方の誤り
// ルール ID は references/strictness-rules.md と対応している。

import { readFileSync, statSync } from 'node:fs';

const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const SVG_SELF = new Set('path rect circle ellipse line polyline polygon use stop image'.split(' '));
const RAW = new Set(['script', 'style', 'textarea', 'title']);
// 終了タグの省略が HTML 仕様上許されない要素。閉じ忘れ = 出力の途中切れを疑う。
const MUST_CLOSE = new Set(
  'html body main section article header footer nav aside div figure svg g text table ul ol details summary pre code script style fieldset h1 h2 h3 h4'.split(' '),
);
const TYPES = ['architecture', 'research', 'decision', 'brief', 'review', 'study', 'portal'];

/* ------------------------------------------------------------------ parser */

function parse(html) {
  const root = { name: '#root', attrs: {}, children: [], parent: null, start: 0 };
  const all = [];
  const comments = [];
  const unclosed = [];
  let cur = root;
  let i = 0;
  const addText = (t) => t && cur.children.push({ name: '#text', text: t, parent: cur, children: [], attrs: {} });

  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) { addText(html.slice(i)); break; }
    addText(html.slice(i, lt));
    i = lt;

    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4);
      if (end === -1) { unclosed.push({ name: '<!-- コメント', start: i }); break; }
      comments.push({ text: html.slice(i + 4, end), start: i });
      i = end + 3;
      continue;
    }
    if (html[i + 1] === '!' || html[i + 1] === '?') {
      const end = html.indexOf('>', i);
      i = end === -1 ? html.length : end + 1;
      continue;
    }

    const close = /^<\/([a-zA-Z][\w:-]*)[^>]*>/.exec(html.slice(i, i + 200));
    if (close) {
      const name = close[1].toLowerCase();
      let n = cur;
      while (n !== root && n.name !== name) n = n.parent;
      if (n !== root) {
        for (let m = cur; m !== n; m = m.parent) if (MUST_CLOSE.has(m.name)) unclosed.push(m);
        cur = n.parent;
      }
      i += close[0].length;
      continue;
    }

    const open = /^<([a-zA-Z][\w:-]*)/.exec(html.slice(i, i + 100));
    if (!open) { addText('<'); i += 1; continue; }

    const name = open[1].toLowerCase();
    const node = { name, attrs: {}, children: [], parent: cur, start: i };
    let j = i + open[0].length;
    let selfClosed = false;
    let terminated = false;
    while (j < html.length) {
      while (/\s/.test(html[j] ?? '')) j++;
      if (html[j] === '>') { j++; terminated = true; break; }
      if (html[j] === '/' && html[j + 1] === '>') { j += 2; selfClosed = true; terminated = true; break; }
      if (html[j] === '/') { j++; continue; }
      let k = j;
      while (k < html.length && !/[\s=/>]/.test(html[k])) k++;
      if (k === j) { j++; continue; }
      const key = html.slice(j, k).toLowerCase();
      j = k;
      while (/\s/.test(html[j] ?? '')) j++;
      let value = '';
      if (html[j] === '=') {
        j++;
        while (/\s/.test(html[j] ?? '')) j++;
        const q = html[j];
        if (q === '"' || q === "'") {
          const end = html.indexOf(q, j + 1);
          if (end === -1) { j = html.length; break; }
          value = html.slice(j + 1, end);
          j = end + 1;
        } else {
          let e = j;
          while (e < html.length && !/[\s>]/.test(html[e])) e++;
          value = html.slice(j, e);
          j = e;
        }
      }
      node.attrs[key] = value;
    }
    if (!terminated) { unclosed.push(node); break; }
    cur.children.push(node);
    all.push(node);
    i = j;

    if (RAW.has(name) && !selfClosed) {
      const re = new RegExp(`</${name}\\s*>`, 'ig');
      re.lastIndex = i;
      const m = re.exec(html);
      const end = m ? m.index : html.length;
      node.children.push({ name: '#text', text: html.slice(i, end), parent: node, children: [], attrs: {} });
      if (!m) unclosed.push(node);
      i = m ? re.lastIndex : html.length;
      continue;
    }
    const inSvg = name === 'svg' || hasAncestor(node, 'svg');
    if (VOID.has(name) || (selfClosed && (inSvg || SVG_SELF.has(name)))) continue;
    cur = node;
  }
  for (let m = cur; m !== root; m = m.parent) if (MUST_CLOSE.has(m.name)) unclosed.push(m);
  return { root, all, comments, unclosed };
}

function hasAncestor(node, ...names) {
  for (let p = node.parent; p; p = p.parent) if (names.includes(p.name)) return true;
  return false;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decode(s) {
  return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e.toLowerCase()] ?? '□';
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n <= 0x10ffff ? String.fromCodePoint(n) : '□';
  });
}

function textOf(node) {
  if (node.name === '#text') return node.text;
  if (node.name === 'script' || node.name === 'style') return '';
  return node.children.map(textOf).join('');
}
const plain = (node) => decode(textOf(node)).replace(/\s+/g, ' ').trim();

/* ------------------------------------------------------------------ SVG */

function charWidth(ch) {
  const c = ch.codePointAt(0);
  const wide =
    (c >= 0x1100 && c <= 0x115f) || (c >= 0x2190 && c <= 0x21ff) || (c >= 0x2460 && c <= 0x27bf) ||
    (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) ||
    (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) ||
    (c >= 0x1f300 && c <= 0x1faff) || (c >= 0x20000 && c <= 0x3fffd);
  if (wide) return 1.0;
  if (/[il.,:;'|!Ij]/.test(ch)) return 0.3;
  if (ch === ' ') return 0.33;
  if (/[MW@%]/.test(ch)) return 0.9;
  if (/[A-Z]/.test(ch)) return 0.68;
  if (/[mw]/.test(ch)) return 0.83;
  return 0.57;
}

const styleProp = (node, prop) =>
  new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i').exec(node.attrs.style ?? '')?.[1].trim();
const num = (v, d = 0) => (v === undefined || v === '' || Number.isNaN(parseFloat(v)) ? d : parseFloat(v));

function checkSvg(svg, label, report) {
  const vb = (svg.attrs.viewbox ?? '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some(Number.isNaN) || vb[2] <= 0 || vb[3] <= 0) {
    report('ERROR', 'M06', `${label}: viewBox がないか不正です`, svg);
    return;
  }
  const [vx, vy, vw, vh] = vb;
  const hidden = svg.attrs['aria-hidden'] === 'true';
  const titled = svg.children.some((c) => c.name === 'title');
  if (!hidden && !svg.attrs['aria-label'] && !svg.attrs['aria-labelledby'] && !titled) {
    report('WARN', 'S05', `${label}: 代替テキストがありません（role="img" と aria-label）`, svg);
  }

  const rects = [];
  const texts = [];
  let skippedTransform = false;
  let missingSize = false;

  const walk = (node, st) => {
    for (const el of node.children) {
      if (el.name === '#text' || ['defs', 'marker', 'symbol', 'clippath', 'mask', 'pattern', 'title', 'desc', 'style'].includes(el.name)) continue;
      const s = { ...st };
      const t = el.attrs.transform;
      if (t) {
        const m = /^\s*translate\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?\s*\)\s*$/.exec(t);
        if (!m) { skippedTransform = true; continue; }
        s.dx += num(m[1]);
        s.dy += num(m[2]);
      }
      const fs = el.attrs['font-size'] ?? styleProp(el, 'font-size');
      if (fs !== undefined) s.fs = num(fs, s.fs);
      s.anchor = el.attrs['text-anchor'] ?? styleProp(el, 'text-anchor') ?? s.anchor;
      s.baseline = el.attrs['dominant-baseline'] ?? styleProp(el, 'dominant-baseline') ?? s.baseline;
      const weight = el.attrs['font-weight'] ?? styleProp(el, 'font-weight');
      if (weight) s.bold = weight === 'bold' || num(weight) >= 600;
      if (/\bd-strong\b/.test(el.attrs.class ?? '')) s.bold = true;

      if (el.name === 'rect') {
        const w = num(el.attrs.width);
        const h = num(el.attrs.height);
        if (w > 0 && h > 0) rects.push({ x: num(el.attrs.x) + s.dx, y: num(el.attrs.y) + s.dy, w, h });
      } else if (el.name === 'text') {
        collectText(el, s);
      } else {
        walk(el, s);
      }
    }
  };

  const collectText = (el, s) => {
    const push = (str, x, y, st) => {
      const value = decode(str).replace(/\s+/g, ' ').trim();
      if (!value) return;
      if (st.fs === undefined) missingSize = true;
      const size = st.fs ?? 16;
      const w = [...value].reduce((a, c) => a + charWidth(c), 0) * size * (st.bold ? 1.05 : 1);
      const left = st.anchor === 'middle' ? x - w / 2 : st.anchor === 'end' ? x - w : x;
      const centered = st.baseline === 'middle' || st.baseline === 'central';
      const top = centered ? y - size * 0.55 : y - size * 0.85;
      texts.push({ value, size, x0: left + st.dx, x1: left + w + st.dx, y0: top + st.dy, y1: top + size * 1.1 + st.dy, ax: x + st.dx, el });
    };
    const spans = el.children.filter((c) => c.name === 'tspan');
    const positioned = spans.some((c) => ['x', 'y', 'dy'].some((k) => k in c.attrs));
    const x = num(el.attrs.x) + num(el.attrs.dx);
    let y = num(el.attrs.y) + num(el.attrs.dy);
    if (!positioned) { push(textOf(el), x, y, s); return; }
    for (const c of el.children) {
      if (c.name === '#text') { push(c.text, x, y, s); continue; }
      const fs = c.attrs['font-size'] !== undefined ? num(c.attrs['font-size']) : s.fs;
      const dy = c.attrs.dy ?? '';
      y = c.attrs.y !== undefined ? num(c.attrs.y) : y + (dy.endsWith('em') ? num(dy) * (fs ?? 16) : num(dy));
      push(textOf(c), c.attrs.x !== undefined ? num(c.attrs.x) : x, y, { ...s, fs, anchor: c.attrs['text-anchor'] ?? s.anchor });
    }
  };

  const rootSize = svg.attrs['font-size'] ?? styleProp(svg, 'font-size');
  walk(svg, { dx: 0, dy: 0, fs: rootSize === undefined ? undefined : num(rootSize), anchor: svg.attrs['text-anchor'] ?? 'start', baseline: undefined, bold: false });

  const q = (s) => `「${s.length > 24 ? `${s.slice(0, 24)}…` : s}」`;
  for (const t of texts) {
    const over = Math.max(vx - t.x0, t.x1 - (vx + vw), vy - t.y0, t.y1 - (vy + vh));
    if (over > 1) {
      report('ERROR', 'M07', `${label}: ${q(t.value)} が viewBox から約 ${Math.ceil(over)} はみ出します`, t.el);
      continue;
    }
    const cy = (t.y0 + t.y1) / 2;
    const box = rects
      .filter((r) => t.ax >= r.x && t.ax <= r.x + r.w && cy >= r.y && cy <= r.y + r.h)
      .sort((a, b) => a.w * a.h - b.w * b.h)[0];
    if (box) {
      const pad = Math.min(t.x0 - box.x, box.x + box.w - t.x1);
      if (pad < -1) report('ERROR', 'M07', `${label}: ${q(t.value)} が箱（幅 ${box.w}）から約 ${Math.ceil(-pad)} はみ出します`, t.el);
      else if (pad < 6) report('WARN', 'M07', `${label}: ${q(t.value)} と箱の縁の余白が約 ${Math.max(0, Math.floor(pad))} しかありません（6 以上を推奨）`, t.el);
    }
    if (t.size < 12) report('WARN', 'S06', `${label}: ${q(t.value)} の font-size ${t.size} は小さすぎます（12 以上）`, t.el);
  }
  for (let a = 0; a < texts.length; a++) {
    for (let b = a + 1; b < texts.length; b++) {
      const p = texts[a];
      const r = texts[b];
      const ox = Math.min(p.x1, r.x1) - Math.max(p.x0, r.x0);
      const oy = Math.min(p.y1, r.y1) - Math.max(p.y0, r.y0);
      if (ox > 2 && oy > 2) {
        const bad = ox > Math.min(p.size, r.size) * 0.5 && oy > Math.min(p.size, r.size) * 0.35;
        report(bad ? 'ERROR' : 'WARN', 'M07', `${label}: ${q(p.value)} と ${q(r.value)} が重なります`, p.el);
      }
    }
  }
  if (missingSize) report('WARN', 'M07', `${label}: font-size 属性のない <text> があります（16 と仮定して検査）`, svg);
  if (skippedTransform) report('WARN', 'M07', `${label}: translate 以外の transform は検査できません。目視で確認してください`, svg);
  if (rects.length > 16 || texts.length > 36) {
    report('WARN', 'S06', `${label}: 要素が多すぎます（箱 ${rects.length} / 文字 ${texts.length}）。図を分割してください`, svg);
  }
}

/* ------------------------------------------------------------------ contrast */

function hexToRgb(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (h.length !== 6) return null;
  return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
}
function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [luminance(hexToRgb(a)), luminance(hexToRgb(b))].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// 波括弧の対応を数えて @media ブロックを取り出す
function splitMedia(css) {
  let base = '';
  const media = [];
  let i = 0;
  while (i < css.length) {
    const at = css.indexOf('@media', i);
    if (at === -1) { base += css.slice(i); break; }
    base += css.slice(i, at);
    const open = css.indexOf('{', at);
    if (open === -1) break;
    let depth = 1;
    let j = open + 1;
    for (; j < css.length && depth; j++) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') depth--;
    }
    media.push({ query: css.slice(at + 6, open).trim(), body: css.slice(open + 1, j - 1) });
    i = j;
  }
  return { base, media };
}

function tokensFrom(css, dataType) {
  const out = {};
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const apply = (match) => {
    for (const [, selectors, body] of rules) {
      if (!selectors.split(',').map((s) => s.trim()).some(match)) continue;
      for (const [, k, v] of body.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*(?=;|$)/g)) out[k] = v;
    }
  };
  apply((s) => s === ':root');
  if (dataType) apply((s) => s === `:root[data-type="${dataType}"]`);
  return out;
}

const PAIRS = [
  ['--fg', '--bg'], ['--fg', '--surface'], ['--fg', '--surface-2'], ['--fg-muted', '--bg'], ['--fg-muted', '--surface'],
  ['--accent', '--bg'], ['--accent', '--surface'], ['--accent', '--accent-soft'], ['--fg', '--accent-soft'],
  ['--accent-fg', '--accent'], ['--info', '--info-soft'], ['--decision', '--decision-soft'], ['--warn', '--warn-soft'],
  ['--danger', '--danger-soft'], ['--ok', '--ok-soft'],
];

function checkContrast(css, dataType, report) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const { base, media } = splitMedia(clean);
  const light = tokensFrom(base, dataType);
  const darkCss = media.filter((m) => /prefers-color-scheme\s*:\s*dark/.test(m.query)).map((m) => m.body).join('\n');
  const themes = [['ライト', light]];
  if (darkCss) themes.push(['ダーク', { ...light, ...tokensFrom(darkCss, null), ...tokensFrom(darkCss, dataType) }]);
  let checked = 0;
  for (const [theme, t] of themes) {
    for (const [f, b] of PAIRS) {
      if (!t[f] || !t[b] || !hexToRgb(t[f]) || !hexToRgb(t[b])) continue;
      checked++;
      const ratio = contrast(t[f], t[b]);
      if (ratio < 4.5) report('ERROR', 'M08', `${theme}: ${f} (${t[f]}) と ${b} (${t[b]}) のコントラスト比 ${ratio.toFixed(2)} < 4.5`);
    }
  }
  if (!checked) report('WARN', 'M08', 'デザイントークン（--fg / --bg など）がないため、コントラストを検査できません');
}

/* ------------------------------------------------------------------ secrets */

const SECRETS = [
  ['AWS アクセスキー', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['秘密鍵', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ['GitHub トークン', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  ['Anthropic / OpenAI 形式の API キー', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}\b/],
  ['Slack トークン', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['Slack Webhook URL', /hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+/],
  ['Google API キー', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
  ['認証情報を含む URL', /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@"'<>]+:[^\s/:@"'<>]{3,}@[\w.-]+/i],
  ['パスワード等の直書き', /\b(?:password|passwd|secret|api[_-]?key|access[_-]?token)\b\s*[:=]\s*["'][^"'\s{}<>]{8,}["']/i],
];
const PII = [
  ['メールアドレス', /\b[A-Za-z0-9._%+-]+@(?!example\.(?:com|org|net)\b)(?!users\.noreply\.)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g, (m) => !/^(?:noreply|no-reply|git)@|\.(?:png|jpe?g|svg|webp)$/i.test(m)],
  ['電話番号', /(?<![\d-])0[789]0-\d{4}-\d{4}(?![\d-])|(?<![\d-])0\d{1,3}-\d{2,4}-\d{4}(?![\d-])/g],
  ['ユーザー名を含むローカルパス', /(?:\/home\/|\/Users\/|[A-Z]:\\Users\\)(?!<|\{|user\b|you\b|username\b)[A-Za-z0-9._-]+/g],
];

/* ------------------------------------------------------------------ main checks */

export function validate(html, { publish = false, template = false, bytes = Buffer.byteLength(html) } = {}) {
  const issues = [];
  const lineAt = (pos) => html.slice(0, pos).split('\n').length;
  const report = (level, rule, message, node) =>
    issues.push({ level, rule, message, ...(node?.start !== undefined ? { line: lineAt(node.start) } : {}) });

  const doc = parse(html);
  const { all } = doc;
  const find = (name) => all.filter((n) => n.name === name);
  const meta = (name) => find('meta').find((m) => (m.attrs.name ?? '').toLowerCase() === name)?.attrs.content?.trim();
  const type = meta('artifact:type');
  const isPortal = type === 'portal';
  const css = find('style').map((s) => s.children[0]?.text ?? '').join('\n');
  const scripts = find('script').filter((s) => !/json/i.test(s.attrs.type ?? ''));
  const js = scripts.map((s) => s.children[0]?.text ?? '').join('\n');

  // M02 / M03 / M04
  if (!/^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype html>/i.test(html)) report('ERROR', 'M02', '<!doctype html> がありません');
  const htmlEl = find('html')[0];
  if (!htmlEl?.attrs.lang) report('ERROR', 'M02', '<html lang="ja"> のように lang を指定してください', htmlEl);
  if (!find('meta').some((m) => (m.attrs.charset ?? '').toLowerCase() === 'utf-8')) report('ERROR', 'M02', '<meta charset="utf-8"> がありません');
  const viewport = meta('viewport');
  if (!viewport || !/width\s*=\s*device-width/.test(viewport)) report('ERROR', 'M03', 'viewport（width=device-width）がありません');
  else if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:\.0)?\b/.test(viewport)) report('ERROR', 'M03', 'viewport で拡大を禁止しないでください');
  const title = find('title').find((t) => !hasAncestor(t, 'svg'));
  if (!title || !plain(title)) report('ERROR', 'M04', '<title> がありません');

  // headings
  const headings = all.filter((n) => /^h[1-6]$/.test(n.name) && !hasAncestor(n, 'template'));
  const h1 = headings.filter((h) => h.name === 'h1');
  if (h1.length !== 1) report('ERROR', 'M04', `h1 はちょうど 1 つにしてください（現在 ${h1.length}）`, h1[1]);
  let prev = 0;
  for (const h of headings) {
    const level = Number(h.name[1]);
    if (prev && level > prev + 1) report('WARN', 'S01', `見出し階層が h${prev} から h${level} に飛んでいます: ${plain(h).slice(0, 30)}`, h);
    prev = level;
  }

  // M05 TL;DR
  if (!isPortal) {
    const tldr = all.find((n) => 'data-tldr' in n.attrs);
    if (!tldr) report('ERROR', 'M05', '冒頭の要約がありません（要約ブロックに data-tldr 属性を付ける）');
    else {
      const firstH2 = headings.find((h) => h.name === 'h2' && h.start < tldr.start);
      if (firstH2) report('ERROR', 'M05', 'TL;DR は最初の h2 より前に置いてください', tldr);
      const len = [...plain(tldr)].length;
      if (len < 30) report('ERROR', 'M05', 'TL;DR の中身がほぼ空です', tldr);
      if (len > 500) report('WARN', 'M05', `TL;DR が長すぎます（${len} 字。300 字前後が目安）`, tldr);
    }
    if (!meta('description')) report('WARN', 'S11', '<meta name="description"> に結論を 1 行で書いてください（ポータルのカードに出ます）');
  }

  // M01 self-contained
  const external = (v) => v && !/^(?:data:|#|about:blank|blob:)/i.test(v.trim());
  const dep = (node, what, value) => report('ERROR', 'M01', `外部ファイルへの依存: <${node.name} ${what}="${value.slice(0, 60)}">`, node);
  for (const n of all) {
    const a = n.attrs;
    if (['script', 'img', 'iframe', 'video', 'audio', 'source', 'track', 'embed', 'input'].includes(n.name) && external(a.src)) dep(n, 'src', a.src);
    if (['img', 'source'].includes(n.name) && a.srcset && !a.srcset.trim().startsWith('data:')) dep(n, 'srcset', a.srcset);
    if (n.name === 'video' && external(a.poster)) dep(n, 'poster', a.poster);
    if (n.name === 'object' && external(a.data)) dep(n, 'data', a.data);
    if (['use', 'image', 'feimage'].includes(n.name) && external(a.href ?? a['xlink:href'])) dep(n, 'href', a.href ?? a['xlink:href']);
    if (n.name === 'link' && /stylesheet|preload|prefetch|preconnect|dns-prefetch|modulepreload|icon|manifest/i.test(a.rel ?? '') && external(a.href)) {
      // ポータルは同一オリジンの manifest / icon を持ってよい
      if (!(isPortal && !/^(?:https?:)?\/\//i.test(a.href))) dep(n, 'href', a.href);
    }
    if (n.name === 'meta' && /refresh/i.test(a['http-equiv'] ?? '')) report('ERROR', 'M13', 'meta refresh は使わないでください', n);
    if (n.name === 'form' && /^(?:https?:)?\/\//i.test(a.action ?? '')) report('ERROR', 'M13', '外部へ送信する form は使えません', n);
    if (n.name === 'base') report('ERROR', 'M13', '<base> は使わないでください', n);
    for (const key of ['href', 'src', 'action']) {
      if (/^\s*javascript:/i.test(decode(a[key] ?? ''))) report('ERROR', 'M13', 'javascript: URL は使えません', n);
    }
    if (Object.keys(a).some((k) => /^on[a-z]+$/.test(k))) report('WARN', 'S10', `インラインのイベント属性があります: <${n.name}>`, n);
    if (n.name === 'img' && !('alt' in a)) report('WARN', 'S05', 'img に alt がありません', n);
  }
  const styleAttrs = all.map((n) => n.attrs.style ?? '').join(';');
  const cssAll = `${css}\n${styleAttrs}`.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/@import\b/.test(cssAll)) report('ERROR', 'M01', 'CSS の @import は使えません');
  for (const m of cssAll.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) {
    if (external(m[2])) report('ERROR', 'M01', `CSS の url() が外部を参照しています: ${m[2].slice(0, 60)}`);
  }
  if (/\b(?:fetch|import|importScripts)\s*\(\s*['"`](?:https?:)?\/\//.test(js) || /\bimport\b[^;\n]*?from\s*['"](?:https?:)?\/\//.test(js) ||
      /\bnew\s+(?:WebSocket|EventSource)\s*\(|\bsendBeacon\s*\(|\.src\s*=\s*['"`]https?:/.test(js)) {
    report('ERROR', 'M01', 'スクリプトが外部と通信しています');
  } else if (!isPortal && /\bfetch\s*\(|\bXMLHttpRequest\b/.test(js)) {
    report('ERROR', 'M01', 'アーティファクトは fetch / XHR を使えません（データは HTML に埋め込む）');
  }
  if (/\beval\s*\(|\bnew\s+Function\s*\(|document\.write\s*\(/.test(js)) report('WARN', 'S10', 'eval / new Function / document.write は避けてください');
  if (/\.innerHTML\s*=|insertAdjacentHTML/.test(js)) report('WARN', 'S10', 'innerHTML への代入があります。外部由来の文字列は textContent で入れてください');

  // M06 / M07
  const svgs = find('svg').filter((s) => !hasAncestor(s, 'svg'));
  svgs.forEach((s, k) => {
    // 大きさ指定・アイコン・スプライト用の装飾 SVG は図解検査の対象外
    const hasText = all.some((n) => n.name === 'text' && (n.parent === s || hasAncestor(n, 'svg')));
    if (s.attrs['aria-hidden'] === 'true' && (!hasText || 'hidden' in s.attrs || /\bicon\b/.test(s.attrs.class ?? ''))) return;
    checkSvg(s, `SVG #${k + 1}`, report);
  });

  // M08
  checkContrast(css, htmlEl?.attrs['data-type'], report);

  // M09 truncation
  if (!/<\/html>\s*(?:<!--[\s\S]*?-->\s*)*$/i.test(html)) report('ERROR', 'M09', 'ファイル末尾が </html> ではありません（出力が途中で切れた可能性）');
  for (const n of doc.unclosed.slice(0, 5)) report('ERROR', 'M09', `閉じられていない要素: <${n.name.replace(/^<!-- /, '!-- ')}>`, n);
  if (!template) {
    const noCode = html.replace(/<(pre|code)\b[\s\S]*?<\/\1>/gi, '');
    const left = [...new Set(noCode.match(/\{\{[A-Z0-9_]+\}\}/g) ?? [])];
    if (left.length) report('ERROR', 'M09', `プレースホルダが残っています: ${left.slice(0, 6).join(' ')}`);
  }
  for (const c of doc.comments) {
    if (/以下省略|省略します|以下同様|残りは同様|rest of (?:the )?(?:code|content)|unchanged/i.test(c.text)) {
      report('ERROR', 'M09', `本文を省略したコメントがあります: ${c.text.trim().slice(0, 40)}`, c);
    }
  }

  // M10 / S07
  if (bytes > 2 * 1024 * 1024) report('ERROR', 'M10', `ファイルが大きすぎます（${(bytes / 1048576).toFixed(1)} MB > 2 MB）`);
  else if (bytes > 300 * 1024) report('WARN', 'S07', `ファイルが ${Math.round(bytes / 1024)} KB あります（300 KB 以下を推奨。画像を縮小する）`);

  // SHOULD: layout
  for (const t of find('table')) {
    let ok = false;
    for (let p = t.parent; p; p = p.parent) if (/\btable-wrap\b/.test(p.attrs?.class ?? '')) ok = true;
    if (!ok && !isPortal) report('WARN', 'S02', 'table は <div class="table-wrap"> で包んでください（狭い画面で崩れます）', t);
  }
  if (!/@media\s+print/.test(css) && !isPortal) report('WARN', 'S03', '@media print がありません');
  if (!/prefers-color-scheme/.test(css)) report('WARN', 'S04', 'ダークモード対応（prefers-color-scheme）がありません');

  // SHOULD: writing
  if (!isPortal) {
    for (const list of all.filter((n) => (n.name === 'ul' || n.name === 'ol') && !/checklist|toc|badges|timeline|kpis/.test(n.attrs.class ?? '') && !hasAncestor(n, 'nav', 'details'))) {
      const items = list.children.filter((c) => c.name === 'li').length;
      if (items > 7) report('WARN', 'S12', `箇条書きが ${items} 項目あります（7 以下に分けるか表にする）`, list);
    }
    for (const p of find('p').filter((p) => !hasAncestor(p, 'details'))) {
      const len = [...plain(p)].length;
      if (len > 220) report('WARN', 'S13', `段落が ${len} 字あります（200 字前後で分ける）: ${plain(p).slice(0, 24)}…`, p);
    }
    const body = find('body')[0];
    const chars = body ? [...plain(body)].length : 0;
    const visuals = svgs.length + find('table').length + all.filter((n) => /\b(?:flow|timeline|kpis|before-after)\b/.test(n.attrs.class ?? '')).length;
    if (chars > 2000 && visuals === 0) report('WARN', 'S14', `本文が約 ${chars} 字あるのに図も表もありません`);
  }

  // metadata
  const metaLevel = publish ? 'ERROR' : 'WARN';
  const metaRule = publish ? 'M12' : 'S09';
  if (!type) report(metaLevel, metaRule, 'meta artifact:type がありません');
  else if (!template && !TYPES.includes(type)) report(metaLevel, metaRule, `artifact:type は ${TYPES.join(' / ')} のいずれかです（現在: ${type}）`);
  const created = meta('artifact:created');
  const validDate = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  };
  if (!created) report(metaLevel, metaRule, 'meta artifact:created がありません');
  else if (!template && !validDate(created)) report(metaLevel, metaRule, 'artifact:created は実在する YYYY-MM-DD 形式です');
  if (!meta('artifact:agent')) report(metaLevel, metaRule, 'meta artifact:agent がありません');

  // M11 secrets / S08 PII
  const haystack = decode(html.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, 'data:…'));
  for (const [name, re] of SECRETS) {
    const m = re.exec(haystack);
    if (m) report(publish ? 'ERROR' : 'WARN', 'M11', `${name}らしき文字列を検出しました（伏せ字にしてください）`);
  }
  for (const [name, re, keep] of PII) {
    const hits = [...haystack.matchAll(re)].map((m) => m[0]).filter(keep ?? (() => true));
    if (hits.length) report('WARN', 'S08', `${name}らしき文字列が ${hits.length} 件あります。公開してよいか確認してください`);
  }

  // MAY (INFO): 認知負荷・アイコン設計・操作性の機械ヒント（終了コードには影響しない）
  if (!isPortal && !template) {
    const headingsWithIcon = all.filter((n) => (n.name === 'h2' || n.name === 'h3') && all.some((c) => c.name === 'svg' && hasAncestor(c, n.name) && c.parent && (c.parent === n || c.parent.parent === n)));
    const h2Count = find('h2').length;
    if (headingsWithIcon.length >= 4 || (h2Count >= 3 && headingsWithIcon.length > Math.ceil(h2Count / 2))) {
      report('INFO', 'Y01', `見出しへのアイコン付与が ${headingsWithIcon.length} 箇所あります（乱用は認知負荷を上げるため、重要な 2〜3 箇所に絞るか SVG 図解内で活用）`, headingsWithIcon[0]);
    }
    for (const h of headingsWithIcon) {
      const hasBadgeWrap = h.children.some((c) => /\bh-icon\b/.test(c.attrs?.class ?? ''));
      if (!hasBadgeWrap) {
        report('INFO', 'Y01', '見出しにアイコンを置く場合は <span class="h-icon"> で囲み、テキストとの余白と背景/枠線を付けてください', h);
        break;
      }
    }
    const diagramSvgs = svgs.filter((s) => s.attrs['aria-hidden'] !== 'true' && !('hidden' in s.attrs));
    for (const ds of diagramSvgs) {
      const rects = all.filter((n) => n.name === 'rect' && hasAncestor(n, 'svg') && n.parent === ds).length;
      const uses = all.filter((n) => n.name === 'use' && hasAncestor(n, 'svg') && n.parent === ds).length;
      if (rects >= 4 && uses === 0) {
        report('INFO', 'Y02', '要素が 4 つ以上の SVG 図解があります。Tabler アイコン（<use href="#ti-..."/>）をノードに添えると役割識別が速くなります', ds);
        break;
      }
    }
    const body = find('body')[0];
    const chars = body ? [...plain(body)].length : 0;
    const sections = all.filter((n) => n.name === 'section' && n.parent?.name === 'main').length;
    const hasToc = all.some((n) => /\btoc\b/.test(n.attrs?.class ?? ''));
    if (chars > 1800 && sections >= 4 && !hasToc) {
      report('INFO', 'Y03', `本文が約 ${chars} 字・${sections} セクションあるため、冒頭に目次（<nav class="toc">）を置くと移動しやすくなります`);
    }
    const asks = all.filter((n) => /\bask\b/.test(n.attrs?.class ?? '') && 'data-ask' in n.attrs);
    if (asks.length > 0 && !/localStorage/.test(js)) {
      report('INFO', 'Y04', '要判断カード（.ask）がありますが localStorage 自動保存が見当たりません（ページ遷移で入力が消えます）');
    }
  }

  return issues;
}

function formatMarkdown(results) {
  const totalErr = results.reduce((s, r) => s + r.errors, 0);
  const totalWarn = results.reduce((s, r) => s + r.warnings, 0);
  const totalInfo = results.reduce((s, r) => s + r.infos, 0);
  const overall = totalErr === 0 ? '✅ PASS' : '❌ FAIL';
  const lines = [
    '<!-- artifact-studio-quality-report -->',
    `### Artifact Studio Quality Report (${overall})`,
    '',
    `検査対象: **${results.length} ファイル** / MUST (ERROR): **${totalErr}** / SHOULD (WARN): **${totalWarn}** / MAY (INFO): **${totalInfo}**`,
    '',
    '| File | Status | MUST | SHOULD | MAY | Size |',
    '| --- | :---: | :---: | :---: | :---: | ---: |',
  ];
  for (const r of results) {
    const badge = r.ok ? '✅ PASS' : '❌ FAIL';
    const kb = typeof r.bytes === 'number' ? `${(r.bytes / 1024).toFixed(1)} KB` : '—';
    lines.push(`| \`${r.file}\` | ${badge} | ${r.errors} | ${r.warnings} | ${r.infos} | ${kb} |`);
  }
  const withIssues = results.filter((r) => r.issues.length > 0);
  if (withIssues.length > 0) {
    lines.push('');
    for (const r of withIssues) {
      lines.push(`<details>`);
      lines.push(`<summary><code>${r.file}</code> — MUST ${r.errors} / SHOULD ${r.warnings} / MAY ${r.infos}</summary>`);
      lines.push('');
      for (const i of r.issues) {
        const icon = i.level === 'ERROR' ? '🔴' : i.level === 'WARN' ? '🟡' : '💡';
        const loc = i.line ? ` (L${i.line})` : '';
        lines.push(`- ${icon} **${i.level}** \`${i.rule}\`${loc}: ${i.message}`);
      }
      lines.push('');
      lines.push('</details>');
    }
  } else {
    lines.push('', 'すべてのファイルで MUST / SHOULD / MAY の指摘はありません。');
  }
  lines.push('', '_Deterministic zero-token check by `validate_artifact.mjs`_');
  return lines.join('\n');
}

/* ------------------------------------------------------------------ CLI */

function main(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith('--')));
  const files = argv.filter((a) => !a.startsWith('--'));
  const known = ['--publish', '--strict', '--template', '--json', '--markdown', '--help'];
  const unknown = [...flags].filter((f) => !known.includes(f));
  if (!files.length || unknown.length || flags.has('--help')) {
    console.error(`${unknown.length ? `不明なオプション: ${unknown.join(' ')}\n` : ''}使い方: node validate_artifact.mjs <file.html>... [--publish] [--strict] [--template] [--json] [--markdown]`);
    return 2;
  }
  let failed = false;
  const results = files.map((file) => {
    let issues;
    let bytes = null;
    try {
      bytes = statSync(file).size;
      issues = validate(readFileSync(file, 'utf8'), {
        publish: flags.has('--publish'), template: flags.has('--template'), bytes,
      });
    } catch (e) {
      issues = [{ level: 'ERROR', rule: 'IO', message: e.message }];
    }
    const errors = issues.filter((i) => i.level === 'ERROR').length;
    const warnings = issues.filter((i) => i.level === 'WARN').length;
    const infos = issues.filter((i) => i.level === 'INFO').length;
    const ok = errors === 0 && !(flags.has('--strict') && warnings);
    if (!ok) failed = true;
    return { file, ok, bytes, errors, warnings, infos, issues };
  });

  if (flags.has('--json')) console.log(JSON.stringify(results, null, 2));
  else if (flags.has('--markdown')) console.log(formatMarkdown(results));
  else {
    for (const r of results) {
      console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.file}  (errors: ${r.errors}, warnings: ${r.warnings}, infos: ${r.infos})`);
      for (const i of r.issues) console.log(`  ${i.level.padEnd(5)} ${i.rule}${i.line ? ` L${i.line}` : ''}  ${i.message}`);
    }
  }
  return failed ? 1 : 0;
}

if (import.meta.main ?? process.argv[1]?.endsWith('validate_artifact.mjs')) {
  process.exitCode = main(process.argv.slice(2));
}
