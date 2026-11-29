$ErrorActionPreference='Stop'
$r='D:\EMAUS_WEB'
$w=Join-Path $r 'apps\web'
$n='D:\EMAUS_NATIVE_BUILD\INTEGRACION_V29'
$apk='D:\EMAUS_NATIVE_BUILD\EMAUS_LOCAL_OFICIAL_V36_INTEGRACION.apk'
if(!(Test-Path $apk)){throw 'V36 APK has not been built'}
$sdk=Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$bt=Join-Path $sdk 'build-tools\36.1.0'
$signer=Join-Path $bt 'apksigner.bat'
$aapt=Join-Path $bt 'aapt2.exe'
$a=Join-Path $sdk 'platform-tools\adb.exe'
$env:JAVA_HOME=Join-Path $env:USERPROFILE '.gradle\jdks\eclipse_adoptium-17-amd64-windows.2'
$env:Path=(Join-Path $env:JAVA_HOME 'bin')+';'+$env:Path
$cert=(& $signer verify --print-certs $apk 2>&1)-join "`n"
if($LASTEXITCODE -ne 0){throw 'Signature verification failed'}
$shaCert=[regex]::Match($cert,'Signer #1 certificate SHA-256 digest:\s*([a-fA-F0-9]+)').Groups[1].Value.ToUpperInvariant()
if($shaCert -ne '835AA33706BC25D54E385474DAE96081C670B01D2C2927462CAB18D3603AEE96'){throw 'Unexpected signing identity'}
$badging=(& $aapt dump badging $apk)-join "`n"
if($LASTEXITCODE -ne 0 -or $badging -notmatch "name='com\.caminoemaus\.emaus'" -or $badging -notmatch "versionCode='36'" -or $badging -notmatch "sdkVersion:'24'" -or $badging -notmatch "native-code:.*'arm64-v8a'" -or $badging -match 'application-debuggable'){throw 'Unexpected APK identity or debug build'}
$installed=(& $a -s APVL6R5623001070 shell dumpsys package com.caminoemaus.emaus)-join "`n"
if($installed -notmatch 'versionCode=36\b' -or $installed -notmatch 'firstInstallTime=2026-10-07 19:43:06'){throw 'Phone update has not been confirmed'}
$hash=(Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash
'APK_SIGNATURE_VERSION_AND_IN_PLACE_UPDATE=PASS'
'APK_SHA256='+$hash
Set-Location $w
& node package-android-release.mjs $apk 36 $hash 24
if($LASTEXITCODE -ne 0){throw 'Packaging failed'}
& node src\download-smoke.mjs
if($LASTEXITCODE -ne 0){throw 'APK download smoke test failed'}
& node src\web-smoke.mjs
if($LASTEXITCODE -ne 0){throw 'Web smoke test failed'}
& node src\web-account-smoke.mjs
if($LASTEXITCODE -ne 0){throw 'Account smoke test failed'}
git -C $r add -- apps/web/src/app.mjs apps/web/src/styles.css apps/web/src/download.html apps/web/src/download-smoke.mjs apps/web/package-android-release.mjs apps/web/RELEASE_ANDROID_V36.ps1
git -C $r diff --cached --check
if($LASTEXITCODE -ne 0){throw 'Diff check failed'}
git -C $r commit -m 'Add public Android download with verified official release metadata'
if($LASTEXITCODE -ne 0){throw 'Commit failed'}
git -C $r push origin web/emaus-v1
if($LASTEXITCODE -ne 0){throw 'Push failed'}
$d='D:\EMAUS_WEB_DEPLOY_V1'
$l=Get-Content -LiteralPath (Join-Path $d '.vercel\project.json') -Raw|ConvertFrom-Json
if($l.projectId -ne 'prj_hdz3NXutrgZaq8mKbIzUDPUTAtgs' -or $l.orgId -ne 'team_pJBf7du5RhhTWZgMMdSwXxaa'){throw 'Wrong project'}
Copy-Item -Path (Join-Path $w 'dist\*') -Destination $d -Recurse -Force
$config=Get-Content -LiteralPath (Join-Path $w 'vercel.json') -Raw | ConvertFrom-Json
$headers=@($config.headers)+@(@{source='/descargas/emaus-android-v36.apk';headers=@(@{key='Content-Type';value='application/vnd.android.package-archive'},@{key='Content-Disposition';value='attachment; filename="emaus-android-v36.apk"'})})
$static=@{framework=$null;headers=$headers}
[IO.File]::WriteAllText((Join-Path $d 'vercel.json'),($static|ConvertTo-Json -Depth 15),[Text.UTF8Encoding]::new($false))
Set-Location $d
$ErrorActionPreference='Continue'
& vercel.cmd deploy --prod --skip-domain --yes --scope jaiderherreras-projects
exit $LASTEXITCODE
