# Update Khorus to 0.6.1 (overlay)

This overlay targets the supplied 0.5.0 snapshot and includes the cumulative 0.6.0 changes. Back up or commit before applying. Stop any running Khorus instance. Extract into the project root next to package.json, not into a nested folder. It does not include generated dist/, node_modules, private audio, optional installed runtime or the user's local diagnostic JSON. Rebuild before launching; do not reuse an old dist/ directory.

```powershell
Set-Location 'C:\mycode\Ekole\Khorus\Khorus'
Expand-Archive "$HOME\Downloads\Khorus-v0.6.1-overlay.zip" -DestinationPath $PWD -Force
npm install
npm test
npm run typecheck
npm start
```

Open http://localhost:4173 (same origin as before for IndexedDB). After closing old tabs, refresh/reopen to activate the new service worker. Test from another PowerShell window in the project:

```powershell
python tools/practice-browser-smoke.py
python tools/karaoke-browser-smoke.py
```

See docs/25-RELEASE-v0.6.1.md for behavior and limitations. If optional SwiftF0 runtime assets are missing, follow README setup steps; the overlay does not remove existing runtime assets.
