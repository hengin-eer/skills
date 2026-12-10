#!/usr/bin/env node
// ログインしていない状態でポータルを読めないことを確認する。読めたら失敗。
//   npm run check:private -- https://artifact-portal.<subdomain>.workers.dev

const base = process.argv[2] ?? process.env.PORTAL_URL;
if (!base) {
  console.error('使い方: npm run check:private -- <ポータルの URL>');
  process.exit(2);
}

let ok = true;
for (const path of ['/', '/manifest.json', '/search.json']) {
  const url = new URL(path, base);
  try {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
    const location = res.headers.get('location') ?? '';
    const toAccess = res.status >= 300 && res.status < 400 && /\.cloudflareaccess\.com\//.test(location);
    const denied = res.status === 401 || res.status === 403;
    if (toAccess || denied) console.log(`OK    ${path}  ${res.status}（認証が必要）`);
    else {
      ok = false;
      console.log(`NG    ${path}  ${res.status}${res.status === 200 ? ' 誰でも読めます' : ' 認証が効いているか確認できません'}`);
    }
  } catch (e) {
    ok = false;
    console.log(`NG    ${path}  接続できません: ${e.message}`);
  }
}
if (!ok) console.log('\nCloudflare Access の設定を確認してください。直るまで workers_dev を false にして再デプロイします。');
process.exitCode = ok ? 0 : 1;
