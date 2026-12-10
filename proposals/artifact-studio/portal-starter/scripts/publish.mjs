#!/usr/bin/env node
// 1つの HTML を検証して public/a/ に取り込み、一覧を作り直す。デプロイはしない。
//   npm run publish:artifact -- <file.html> [--slug name] [--force]

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { ARTIFACTS, buildIndex, extract, loadValidator } from './build-index.mjs';

async function main(argv) {
  const force = argv.includes('--force');
  const slugAt = argv.indexOf('--slug');
  const slugArg = slugAt >= 0 ? argv[slugAt + 1] : undefined;
  const file = argv.find((a, i) => !a.startsWith('--') && !(slugAt >= 0 && i === slugAt + 1));
  if (!file) throw new Error('使い方: npm run publish:artifact -- <file.html> [--slug name] [--force]');

  // npm run は cwd をパッケージ直下に変えるので、呼び出し元を基準に解決する
  const source = resolve(process.env.INIT_CWD ?? process.cwd(), file);
  const html = readFileSync(source, 'utf8');
  const validate = await loadValidator();
  const issues = validate(html, { publish: true, bytes: statSync(source).size });
  for (const i of issues) console.log(`  ${i.level.padEnd(5)} ${i.rule}  ${i.message}`);
  if (issues.some((i) => i.level === 'ERROR')) throw new Error('検証に失敗したため公開しません。');

  const { created } = extract(html);
  const stem = (slugArg ?? basename(source, '.html'))
    .replace(/^\d{4}-\d{2}-\d{2}-/, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!stem) throw new Error('URL に使える名前がありません。--slug english-name を指定してください。');
  const name = `${created}-${stem}.html`;
  const dest = join(ARTIFACTS, name);
  const existed = existsSync(dest);
  if (existed && !force) throw new Error(`a/${name} は既にあります。上書きするなら --force を付けてください。`);

  mkdirSync(ARTIFACTS, { recursive: true });
  const backup = existed ? readFileSync(dest) : null;
  copyFileSync(source, dest);
  try {
    await buildIndex();
  } catch (e) {
    if (!backup) unlinkSync(dest);
    throw e;
  }
  console.log(`\n取り込みました: public/a/${name}`);
  console.log('次: 内容を確認して npm run deploy（デプロイするまで公開されません）');
}

main(process.argv.slice(2)).catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
