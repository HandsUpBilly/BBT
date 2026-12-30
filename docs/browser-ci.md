# Browser CI and release qualification

The full suite is split into 31 jobs across eleven Playwright projects.
WebKit jobs run one worker; Chromium and Firefox jobs run two. At most eight
browser jobs run concurrently. This isolates WebKit after a repeated round stopped
producing frames during a home-page animation with two concurrent workers.
No assertion, action timeout or retry policy is relaxed. Chromium,
WebKit and Firefox are installed only where required. This is browser emulation,
not evidence of a physical iOS Safari run.

`Browser Matrix` invokes `browser-suite.yml` three times **sequentially**, at the
same checked-out revision. A failed or cancelled round prevents the next round.
Each round runs discovery validation, every shard, report merging and result
inventory validation. Retries are zero. The final `Browser release gate` also
requires deployment smoke for PRs and staging pushes. No workflow merges or
promotes to production.

## Inventory and skips

`client/ci/browser-inventory.json` is the reviewed list of project/file/test
identities and expected results. The integrated release covers 513 cases:
430 required passes and 83 reviewed capability skips, including 14 coaching
cases across seven projects. It is not regenerated in CI. For an intentional
coverage change, run:

```sh
cd client
npx playwright test -c playwright.full.config.ts --list --reporter=json > inventory-discovered.json
node ci/browser-inventory.mjs discovery inventory-discovered.json
node --test ci/browser-inventory.test.mjs
```

Edit the manifest to match the reviewed coverage change. Runtime skip entries
must name the exact capability reason; they are limited to tests whose viewport
or input contract does not apply. Data-dependent roll tests must produce their
required rolls, never skip. The merged JSON report must contain every identity
exactly once with its expected status. Missing tests, new unreviewed tests,
duplicate results, retries, unexpected skips, expected failures, interrupted
tests and runner errors all fail qualification. Every spec must be discovered
in at least one project.

## WebKit execution

All 31 jobs run on Ubuntu 26.04, matching the host verified by the
deployment and pitch smoke tests. Each WebKit shard has its own host and a
single worker. The 24 WebKit shards exercise all six WebKit projects.
Long phone sessions have stalled while waiting for a frame during login and
Settings interactions. The iPhone SE suite uses 12 groups, the large iPhone
uses five and the landscape iPhone uses three. Each group starts with a
fresh WebKit process. The Stadium tests use distinct worker fixtures to avoid
reusing one browser across nine navigation, zoom and rotation scenarios.
The tutorial guide tests also start separately from the touch suite. Its
magnification and restart cases each use a fresh browser. The same worker
limit, actions and timeouts apply.
Desktop WebKit uses two groups. All 31 reports must
be present before the same 513-case inventory is checked.

GitHub abandoned macOS jobs before setup on both macOS 15 and 26. Reducing
the number of requested macOS hosts to two still left jobs without a runner.
Previous headless Linux runs saw intermittent frame stalls. Any recurrence
still fails the run. Keep the same timeouts, assertions, reports and zero
retries. Linux WebKit lacks macOS-specific rendering coverage. Verify native
Safari separately when required.

## Diagnostics and time limits

Browser shards use the signed Ubuntu archive over HTTPS in place of the
runner's Azure mirror. Several jobs exhausted the full 25 minutes downloading
system packages before Playwright could start. The package suites, signature
checks, browser versions and test timeouts are unchanged.

Each shard has a 13-minute Playwright deadline inside a 15-minute test step and
a 25-minute job,
leaving time to upload diagnostics. Default test timeout is 45s;
existing explicitly longer multi-stage flows retain their bounded overrides.
Screenshots, videos and traces are retained on failure. All blob reports and
failure files are uploaded, and each round merges a separate HTML/JSON report.
Artifacts expire after fourteen days. Missing shard reports fail the gate.
Report upload runs even when result inventory validation fails.

## Deployment smoke

`playwright.deployment.config.ts` has no local web server. It accepts only
`deploy-preview-N--turn-16.netlify.app` or `staging--turn-16.netlify.app` HTTPS
origins and requires a full expected commit SHA. The build emits `build-info.json`
from Netlify's `COMMIT_REF`. A bounded wait rejects stale previews, failed builds
and accidentally substituted deployments. Preview and staging contexts explicitly
continue builds for workflow/documentation-only changes too, so their build-info
commit can satisfy the exact-revision gate.

Smoke covers Classic and Stadium login surfaces, asset loading, uncaught browser
errors, published catalogue responses and anonymous denial of draft/history
reads on Chromium and WebKit. Browser writes are intercepted to avoid analytics,
login or content changes in shared storage. Editor write-flow tests instead use
isolated mocked API responses. These mocks do not establish server correctness;
shared and Netlify handler tests remain part of Verify.

The unconditional `Pitch UI Smoke` PR check includes home, layout, Stadium and
split navigation. It no longer depends on a narrow path list.

## Regression coverage

- Desktop Classic/Stadium pitch coordinates and dimensions stay fixed through action selection, confirmation and cancellation. Coverage includes Chromium, WebKit, Firefox and desktop touch.
- Universe creation, tree collapse/expansion and a large rendered-tree overflow stress check cannot move or shrink the desktop pitch. The real universe-switching flow still verifies board restoration.

- Real block splits, repeated 2×/Fit, touch controls and rotation with restored
  square geometry, containment and universe state.
- Classic/Stadium preferences, interface switching during a plotted move,
  tutorial selection, formations, puzzle completion and replay.
- Direct and chain pushes must offer on-pitch destinations before crowd options
  in both views. Existing rules tests cover forced crowd termination and objective
  completion.
- Editor 409 responses retain unsaved edits; Save Draft does not publish;
  publication requires confirmation and sends both revision guards.
- Landscape route clearing remains reachable alongside the status text; returning
  from rankings restores the clicked card even when the last scroll event is pending.
- Android split popovers stay inside the viewport. Short landscape inspection
  must not resize the board between pointer events. Portrait comparisons align
  their statistics; narrow landscape rails stack complete, scrollable cards.

## Rollout and approval

Keep this PR draft until all checks are green and three consecutive full rounds
have passed. Any code or coverage change restarts qualification. Do not use a
failed-jobs-only rerun as evidence of a new full run. The gate rejects rerun
attempts; start a fresh workflow dispatch or new revision instead.

Required branch checks should be `verify`, `pitch-navigation`, and
`Browser release gate` on staging and main, with up-to-date checks required.
The currently inspected Main Protect ruleset has no required status checks and
allows administrator/maintainer bypass. Repository administration must be
verified separately; a green workflow alone does not enforce a merge policy.
Physical-device Safari validation is still a separate check. Production merge
and deployment require Oliver's approval even after automated qualification.

## Initial evidence

The original PR baseline (run 49088328417) completed 476 cases: 386 passed,
83 capability skips, seven failures, zero flakes. All 83 skip identities and
reasons were checked against the manifest. Failures were concentrated in short
landscape iPhone interactions/layout and Android split-popover containment.
The initial TypeScript failure was the large-phone `screen` option at the wrong
level; it belongs in `contextOptions`. This baseline does not count towards the
three successful qualification rounds.
