const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..', 'apps', 'mobile');
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const blocked = new Set(app.expo.android.blockedPermissions);
for (const permission of [
  'READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO',
  'READ_MEDIA_VISUAL_USER_SELECTED', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE',
]) {
  assert(blocked.has('android.permission.' + permission), permission + ' must be blocked');
}
for (const relative of ['src/app/(tabs)/memories.tsx', 'src/app/memories/add-photo.tsx']) {
  const code = fs.readFileSync(path.join(root, relative), 'utf8');
  assert(!code.includes('requestMediaLibraryPermissionsAsync('), relative + ' requests broad media access');
  assert(code.includes('ImagePicker.launchImageLibraryAsync('), relative + ' must retain the system picker');
}
const manifest = fs.readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
for (const name of ['READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO', 'READ_MEDIA_VISUAL_USER_SELECTED', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE']) {
  const expected = 'android:name="android.permission.' + name + '" tools:node="remove"';
  assert(manifest.includes(expected), name + ' missing native manifest removal');
}
console.log('EMAUS_PLAY_MEDIA_POLICY=PASS');
