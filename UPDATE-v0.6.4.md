# Installation — overlay v0.6.4

Base exacte : 0.6.3+repertoire.2.listen.2. Arrêter Khorus, sauvegarder/committer le dépôt. Extraire le ZIP dans le projet (à côté de package.json) avec remplacement. Aucun npm install : aucune dépendance modifiée. Le manifeste indique les hashes avant et après. Les fichiers générés et les données utilisateur ne sont pas inclus.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    Set-Location 'C:\mycode\Ekole\Khorus\Khorus'
    if ((Get-Content package.json -Raw | ConvertFrom-Json).version -ne '0.6.3+repertoire.2.listen.2') { throw 'Version de base incompatible' }
    Expand-Archive "$HOME\Downloads\Khorus-v0.6.4-overlay.zip" -DestinationPath $PWD -Force
    npm test
    if ($LASTEXITCODE -ne 0) { throw 'Tests en échec' }
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw 'Typecheck en échec' }
    foreach ($test in @('test-server-smoke.py','listen-browser-smoke.py','listen-transport-browser-smoke.py','practice-memory-browser-smoke.py','practice-browser-smoke.py','karaoke-browser-smoke.py','repertoire-browser-smoke.py')) {
        python -u "tools\$test"
        if ($LASTEXITCODE -ne 0) { throw "Échec : $test" }
    }
    npm start
}
```

Fermer les anciens onglets, puis rouvrir http://localhost:4173 pour activer le cache PWA actualisé. Les tests utilisent des ports isolés, pas l'IndexedDB de production. Les bundles facultatifs ne sont pas inclus. L'overlay n'effectue pas de rollback automatique ; restaurer la sauvegarde si nécessaire.
