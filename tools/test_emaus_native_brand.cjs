const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const mobile = path.resolve(__dirname, '../apps/mobile');
const cfg = JSON.parse(fs.readFileSync(path.join(mobile, 'app.json'), 'utf8')).expo;
const digest = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(digest(path.join(mobile,'assets/brand/emaus-icon.png')), 'e7ffbb59050ac760652895af2094f1729b7ea2cc340238a14e7fe3971532324f');
assert.equal(cfg.icon, './assets/brand/emaus-icon.png');
assert.equal(cfg.android.adaptiveIcon.foregroundImage, './assets/brand/android-icon-foreground.png');
assert.equal(cfg.android.adaptiveIcon.backgroundImage, './assets/brand/android-icon-background.png');
const splash = cfg.plugins.find(x=>Array.isArray(x)&&x[0]==='expo-splash-screen')[1];
assert.equal(splash.image,'./assets/brand/splash-mark.png');
assert.equal(splash.backgroundColor,'#F8F2E7');
const src = path.join(mobile,'android/app/src/main/res');
let count=0;
for(const density of ['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi']){
 for(const name of ['ic_launcher.webp','ic_launcher_round.webp','ic_launcher_foreground.webp','ic_launcher_background.webp','ic_launcher_monochrome.webp']){
  assert.ok(fs.statSync(path.join(src,'mipmap-'+density,name)).size>0); count++;
 }
 assert.ok(fs.statSync(path.join(src,'drawable-'+density,'splashscreen_logo.png')).size>30000); count++;
}
const manifest = fs.readFileSync(path.join(mobile,'android/app/src/main/AndroidManifest.xml'),'utf8');
assert.match(manifest,/android:allowBackup="false"/);
assert.match(manifest,/android.permission.CAMERA" tools:node="remove"/);
assert.ok(fs.readFileSync(path.join(src,'values/strings.xml'),'utf8').includes('EMA'));
console.log('EMAUS_NATIVE_BRAND=PASS; generated resources='+count+'; versionCode='+cfg.android.versionCode);
