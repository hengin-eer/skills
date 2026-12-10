#!/usr/bin/env node
// public/a/ の HTML をすべて検証し、一覧用の manifest.json と検索用の search.json を作る。
// 1件でも検証に失敗したら何も書き出さずに終了する（= デプロイも止まる）。

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const PUBLIC = join(ROOT, 'public');
export const ARTIFACTS = join(PUBLIC, 'a');
const SEARCH_CHARS = 6000;

export async function loadValidator() {
  const tail = 'artifact-studio/scripts/validate_artifact.mjs';
  const candidates = [
    process.env.ARTIFACT_VALIDATOR,
    join(ROOT, 'scripts/validate_artifact.mjs'),
    join(ROOT, '../skill-draft/scripts/validate_artifact.mjs'),
    join(ROOT, '../skills', tail),
    join(homedir(), '.claude/skills', tail),
    join(homedir(), '.agents/skills', tail),
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) {
    throw new Error('validate_artifact.mjs が見つかりません。ARTIFACT_VALIDATOR にパスを指定するか、scripts/ にコピーしてください。');
  }
  return (await import(pathToFileURL(resolve(found)).href)).validate;
}

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith('.') || e.isSymbolicLink()) return [];
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith('.html') ? [p] : [];
  });
}

const decode = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

export function extract(html) {
  const head = html.slice(0, html.search(/<\/head>/i) + 1 || html.length);
  const metas = {};
  for (const [tag] of head.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const name = /\bname\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (name && content) metas[name.toLowerCase()] = decode(content[1] ?? content[2]).trim();
  }
  const body = html.slice(Math.max(0, html.search(/<body\b/i)));
  const text = decode(body.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim();
  return {
    title: decode(/<title>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? '').trim(),
    description: metas.description ?? '',
    type: metas['artifact:type'] ?? '',
    created: metas['artifact:created'] ?? '',
    agent: metas['artifact:agent'] ?? '',
    model: metas['artifact:model'] ?? '',
    project: metas['artifact:project'] ?? '',
    tags: (metas['artifact:tags'] ?? '').split(',').map((t) => t.trim()).filter(Boolean),
    asks: (body.match(/<fieldset\b[^>]*\bdata-ask=/gi) ?? []).length,
    text: text.slice(0, SEARCH_CHARS),
  };
}

export async function buildIndex() {
  const validate = await loadValidator();
  const files = walk(ARTIFACTS);
  const items = [];
  const texts = {};
  let failed = 0;

  for (const file of files) {
    const html = readFileSync(file, 'utf8');
    const bytes = statSync(file).size;
    const path = relative(PUBLIC, file).split(sep).join('/');
    const errors = validate(html, { publish: true, bytes }).filter((i) => i.level === 'ERROR');
    if (errors.length) {
      failed++;
      console.error(`FAIL ${path}`);
      for (const e of errors) console.error(`  ${e.rule}  ${e.message}`);
      continue;
    }
    const { text, ...meta } = extract(html);
    items.push({ path, ...meta, bytes });
    texts[path] = text;
  }
  if (failed) throw new Error(`${failed} 件が検証に失敗しました。manifest.json は更新していません。`);

  items.sort((a, b) => b.created.localeCompare(a.created) || b.path.localeCompare(a.path));
  writeFileSync(join(PUBLIC, 'manifest.json'), `${JSON.stringify({ generatedAt: new Date().toISOString(), items }, null, 1)}\n`);
  writeFileSync(join(PUBLIC, 'search.json'), `${JSON.stringify(texts)}\n`);
  console.log(`manifest.json: ${items.length} 件`);
  return items;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildIndex().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
