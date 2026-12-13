const url = process.env.E2E_DEPLOY_URL;
const sha = process.env.E2E_EXPECTED_SHA;
if (!/^https:\/\/(?:deploy-preview-\d+|staging)--turn-16\.netlify\.app$/.test(url ?? '')) throw Error('Only preview/staging is allowed');
if (!/^[a-f0-9]{40}$/.test(sha ?? '')) throw Error('Exact SHA required');
const deadline = Date.now() + 10 * 60_000;
while (Date.now() < deadline) {
  try {
    const response = await fetch(`${url}/build-info.json?revision=${sha}`, { signal: AbortSignal.timeout(10_000), cache: 'no-store' });
    if (response.ok && (await response.json()).commit === sha) { console.log('Expected deployment revision is ready:', sha); process.exit(0); }
  } catch { /* A previous deployment may still be live while this one builds. */ }
  await new Promise(resolve => setTimeout(resolve, 10_000));
}
throw Error('Expected deployment revision did not become available within ten minutes');
