# Khorus 0.6.2 — Replay and test-server hotfix

Base: installed v0.6.1. Stop the running application and back up or commit local changes. Extract the overlay into the repository root (where package.json lives). Run `npm test`, `npm run typecheck`, and `python tools/test-server-smoke.py`. No `npm install` is required when TypeScript is already installed; this avoids pruning manually installed optional runtimes. Restart at the existing URL; close old tabs and reload if the service worker still serves 0.6.1.

## Changes
- The voice replay panel is independent of the report, so unscored accompanied practice can display it.
- When opt-in PCM replay is incomplete, the UI reports that fact and can play only the longest actual contiguous excerpt within the requested interval. No synthetic samples, concatenation across gaps, score changes, or persistence. Invalid/absent PCM is explicitly reported. The previous strict API continues to reject gaps.
- The Python server helper uses a temporary file for startup logs rather than a background pipe reader. Termination and kill waits are bounded to 5 seconds each; cleanup is idempotent. Windows confirmation is pending.
- Browser smoke tests assert that a real audio blob is present, not just that the diagnostic panel is visible, and print replay status.
- Updated UI version and service worker cache name.

## Evidence
The user’s Windows v0.6.1 log shows the original-song and instrumental sessions reach TERMINÉ, but replay is hidden. The original-song panel nesting defect is confirmed by source inspection. The exact reason for absent instrumental PCM is not established; the new diagnostics expose the failure instead of hiding it. The user’s traceback identifies stop_server -> child.stdout.close() as the blocking cleanup step.

Linux development environment: 161/161 Node tests, strict typecheck, two-server cleanup smoke passed. Chromium navigation refused with ERR_BLOCKED_BY_ADMINISTRATOR; actual replay and Windows cleanup must be rerun on the user’s PC. No claims about physical microphone accuracy, leakage or actual time stretch. No dependency versions changed.
