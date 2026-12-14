---
name: project-verify-and-qa
description: >-
  Runbook for verifying changes, deploying Prisma migrations to both MySQL databases,
  and running isolated Expo Web browser verification on Windows PowerShell 5.1 in this
  boarding-house management monorepo. Use before reporting completion of code or schema
  changes, or when seeding/resetting QA data.
---

# Project Verification, Dual-DB Migration & Isolated QA Runbook

Follow these procedures on Windows PowerShell 5.1 (no `&&`/`||`, use `;` and check `$LASTEXITCODE`).
`rg` is not on PATH here: use `codegraph_explore` first, or PowerShell `Get-ChildItem | Select-String`.

## 1. Deploy Prisma Migrations to Both Databases

Root `.env` lives at `..\.env` when CWD is `backend/`. Always deploy to **both** `quan_ly_nha_tro` and `quan_ly_nha_tro_test`, then verify zero drift:

```powershell
Set-Location backend
npx prisma migrate deploy
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$origUrl = $env:DATABASE_URL
$line = @(Get-Content ..\.env | Where-Object { $_ -match '^DATABASE_URL=' })[0]
$env:DATABASE_URL = ($line -replace '^DATABASE_URL=', '').Trim('"') -replace '/quan_ly_nha_tro(\?|$)', '/quan_ly_nha_tro_test$1'
npx prisma migrate deploy
$testCode = $LASTEXITCODE
$env:DATABASE_URL = $origUrl
if ($testCode -ne 0) { exit $testCode }

npx prisma validate
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx prisma migrate dev   # Must report: Already in sync, no schema change or pending migration was found.
```

> Do not rely on `prisma migrate diff --from-config-datasource --to-schema` blindly on MySQL/MariaDB without inspecting the generated SQL for spurious FK drops/duplicates.

## 2. Full Static, Unit & Integration Checks

Run the checks relevant to modified workspaces (all of them before final sign-off):

```powershell
npm run build:shared
npm run typecheck --workspace @lvtn/shared
npm run typecheck --workspace backend        # uses tsconfig.typecheck.json (src + scripts + tests)
Set-Location backend; npx tsc -p tsconfig.typecheck.json --noEmit --noUnusedLocals; npx prisma validate; Set-Location ..
npm run typecheck --workspace mobile
node mobile/scripts/check-auth-client.mjs

# Hardcoded hex scan (must be 0 matches outside theme.ts)
$hexHits = Get-ChildItem -Path mobile/src -Recurse -File -Include '*.ts','*.tsx' |
  Where-Object { $_.Name -ne 'theme.ts' } |
  Select-String -Pattern '#[0-9a-fA-F]{3,8}\b'
Write-Output "HEX_MATCHES=$($hexHits.Count)"

Set-Location mobile; npx eslint src tests --max-warnings 0; npx jest --runInBand --testTimeout=15000; Set-Location ..
npm test --workspace backend                 # ~7-8 min sequential on quan_ly_nha_tro_test; keep PC awake
```

## 3. Isolated Expo Web Click-Through Verification

Never wipe `quan_ly_nha_tro` or collide with the user's ports `3000`/`8081`. Run temporary servers against `quan_ly_nha_tro_test` on ports `3002` / `8083`:

1. **Seed QA data + daily cron on `quan_ly_nha_tro_test`** (read the exact printed QA password from stdout — do not guess it):
   ```powershell
   $env:DATABASE_NAME = 'quan_ly_nha_tro_test'
   npm run qa --workspace backend -- seed --fresh --yes
   npm run qa --workspace backend -- cron today
   ```
2. **Start temporary daemons (`IsDaemon: true`):**
   - Backend (`3002`):
     ```powershell
     Set-Location backend; $env:PORT = '3002'; $env:DATABASE_NAME = 'quan_ly_nha_tro_test'; npx tsx src/index.ts
     ```
   - Expo Web (`8083`):
     ```powershell
     Set-Location mobile; $env:EXPO_PUBLIC_API_URL = 'http://127.0.0.1:3002'; npx expo start --web --port 8083 -c
     ```
3. **Click through modified flows** with the `browser` subagent at `http://localhost:8083` (`390x844`), verify against `BROWSER_HOST_FACTS`, and inspect the host-verified screenshot.
4. **Always clean up & re-typecheck mobile:**
   - Reset `quan_ly_nha_tro_test`: `$env:DATABASE_NAME = 'quan_ly_nha_tro_test'; npm run qa --workspace backend -- reset --yes`
   - Kill both temporary daemon tasks (`3002` and `8083`).
   - Re-run `npm run typecheck --workspace mobile` **after** Expo stops (guards against Windows backslash paths in `.expo/types/router.d.ts`).
