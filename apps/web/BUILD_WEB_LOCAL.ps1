$ErrorActionPreference='Stop'
$w='D:\EMAUS_WEB\apps\web'
$m=Join-Path ('D:\Proyecto EMA'+[char]0xda+'S') 'apps\mobile'
Set-Location $w
$cfg=@{}
foreach($line in Get-Content -LiteralPath (Join-Path $m '.env.local')){
 if($line -match '^\s*(EXPO_PUBLIC_SUPABASE_URL|EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)\s*=\s*(.*)$'){$cfg[$Matches[1]]=$Matches[2].Trim().Trim([char]34,[char]39)}
}
$env:EMAUS_PUBLIC_SUPABASE_URL=$cfg['EXPO_PUBLIC_SUPABASE_URL']
$env:EMAUS_PUBLIC_SUPABASE_KEY=$cfg['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY']
if($env:EMAUS_PUBLIC_SUPABASE_URL -ne 'https://xxcxmzawxsgmcdzzrcsh.supabase.co' -or !$env:EMAUS_PUBLIC_SUPABASE_KEY -or !$env:EMAUS_PUBLIC_SUPABASE_KEY.StartsWith('sb_publishable_')){throw 'Original project config not found'}
& npm.cmd run build
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
'ORIGINAL_PUBLIC_CONFIGURATION=PASS'
Get-Item dist\index.html,dist\app.js,dist\styles.css|Select-Object Name,Length
