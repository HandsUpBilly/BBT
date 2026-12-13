# Browser CI rollout

Browser Matrix runs on PRs to staging/main, pushes, manual dispatch and nightly.
It preserves the seven existing device projects and adds four. Sixteen jobs,
eight concurrent runners maximum, two workers each. No retries. The existing
Verify and Pitch UI Smoke workflows remain unchanged during rollout.

The Browser release gate checks all matrix jobs and the merged report. It
does not yet enforce a test inventory or skip allowlist. Do not enable required
branch checks until the baseline has passed three complete runs and the
inventory gate is implemented. Inspect failures rather than weakening assertions.
Artifacts contain synthetic test data only; do not run authenticated production
sessions in this suite.

Next steps before production promotion:
- Audit discovery counts and skips by project; add a reviewed inventory manifest.
- Repair stale selectors and use bounded geometry tolerances.
- Extend the existing Stadium zoom regression with touch and orientation changes.
- Add crowd/chain-push, Classic/Stadium, puzzle and editor regression coverage.
- Add unconditional critical smoke and isolated Netlify preview/staging smoke.
- Validate actual iOS Safari on a physical device or device service.
- Require Verify and Browser release gate on staging/main once validated;
  verify preview/staging revision and deployment controls before main promotion.
- Pin action SHAs and assess runner quota and artifact retention.

No production deploy or branch protection change is part of the initial PR.
