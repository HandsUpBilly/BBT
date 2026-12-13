# Mobile controls and interactive coaching

Status: Implemented on `codex/mobile-coaching`; local validation complete; awaiting cross-browser and product review. Separate from browser CI PR #441.

| Feedback | Implementation |
| --- | --- |
| Too much introductory reading | One live, state-specific instruction below the pitch replaces stacked automatic objective/concept panels. The concept library remains available. |
| Names mean little to beginners | Action selection leads with team and position; names are secondary. Player inspection includes team and position. |
| Players too small | Stadium tutorial drills start zoomed on the carrier using the existing pitch focus. Zoomed portrait cell size uses viewport width so opening controls does not shrink tokens. |
| Menus obscure players | Action menu and route/transfer confirmations render into a dedicated dock outside the pitch. Mobile inspection sits within the dock. |
| Route confirmation confusing | Start action, preview, waypoint and final confirmation receive separate instructions. Final buttons have visible text. |
| Hand-off confusion | Transfers include movement by default. A guard warns before completing a hand-off movement without a standing adjacent receiver or possession. Invalid receiver taps explain the reason instead of silently cancelling. |
| Wants demonstrations | Replayable animated tap examples for movement and hand-off, with reduced-motion support, plus the existing manual concept diagrams. |
| Player differentiation | Team outlines use contrasting colours and solid/dashed styles; portrait tokens show position codes. |
| Zoom crops controls | Only the pitch scrolls and zooms. Fit pitch is always available in the mobile shortcuts; browser zoom remains enabled. |
| Dense overlapping hatching | Reachability uses light fills; tackle zones are quieter; previews show numeric roll requirements. A compact key remains below controls. |
| Competing inspection/activation prompts | One next-action instruction; player details explicitly labelled as inspection. |
| Replay needs explanation | Recorded rolls and cumulative probability produce a plain-language result. Tutorial completion offers Try another route before continuing. |
| Expired sign-in notice | Investigated: AuthProvider retains the cached identity and displays expiration; the recording does not establish a login defect. No authentication policy was changed. |

## Rules boundary

The existing rules engine deliberately consumes an activation when movement ends without an eligible receiver. This change protects that interaction in the UI rather than changing scoring, activation budgets, catch eligibility or rollback rules. An already-activated standing teammate remains a valid receiver. The guard does not mutate game state. Cancel/clear route remain available for replanning.

## Review limits

The linked app opened from WhatsApp and real Google/Discord re-authentication require a device/account session; these were investigated in code, not reproduced against a real account. Local Chromium viewport checks do not substitute for iOS Safari. Keep the draft unmerged until the normal browser checks and product review are satisfactory.

## Checks

- `npm run verify`: passed lint, 183 shared tests, 67 function tests, 723 client tests, production build and all 33 function bundles.
- Coaching browser flows: 6 passed across Chromium portrait (375×667), landscape (750×340) and desktop (1440×900), including completed hand-off, invalid-transfer warning, movement completion, retry and reduced-motion demonstrations.
- Touch/mobile control regressions: 10 passed, including route preview/editing, confirmation geometry and Parallel Universe controls.
- Tutorial guide checks: 8 passed; 7 project-inapplicable cases skipped.
- Layout checks: 13 passed initially; the remaining full-fit assertion was corrected to check the viewport's limiting dimension and square cells, then passed on rerun. Clipping and minimum target-size assertions were retained.
- WebKit/Safari was not run: the required browser binary was absent and the browser download failed. The local phone project used Chromium, not Safari. The full browser matrix remains separate work in PR #441.
- Local guest tests used bundled scenarios; live authentication and API integration were not validated. Vite logged unavailable API proxy requests during those checks.
