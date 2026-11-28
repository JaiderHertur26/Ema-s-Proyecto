import { EditorialHero } from '@/components/emaus/editorial-hero';
import { useCallback, useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { colors, fonts, radius } from '@/design/tokens';
import {
  readAccountProtection,
  requestAccountEmail,
  setAccountRecoveryPassword,
  verifyAccountEmail,
} from '@/services/auth/account-protection-service';
import { useAuthIdentity } from '@/services/auth/auth-provider';

type Account = Awaited<ReturnType<typeof readAccountProtection>>;

export default function ProtectAccountScreen() {
  const db = useSQLiteContext();
  const auth = useAuthIdentity();
  const [account, setAccount] = useState<Account | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const result = await readAccountProtection(db);
    setAccount(result);
    if (result.email) setEmail(result.email);
  }, [db]);

  useEffect(() => {
    let alive = true;
    readAccountProtection(db)
      .then((result) => { if (alive) { setAccount(result); if (result.email) setEmail(result.email); } })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : 'No se pudo consultar la cuenta.'); });
    return () => { alive = false; };
  }, [db]);

  async function act(action: () => Promise<void>) {
    if (working) return;
    setWorking(true);
    setError(null);
    setSuccess(null);
    try { await action(); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar la operación.'); }
    finally { setWorking(false); }
  }

  function request() {
    void act(async () => {
      await requestAccountEmail(db, email);
      setShowCode(true);
      setSuccess('Enviamos una solicitud de verificación. Revisa tu correo y escribe el código si lo recibes.');
    });
  }

  function verify() {
    void act(async () => {
      await verifyAccountEmail(db, email, code);
      setCode('');
      await reload();
      await auth.refreshCloudIdentity();
      setSuccess('Correo confirmado para esta misma identidad. Ahora establece una contraseña segura.');
    });
  }

  function savePassword() {
    if (password !== confirm) { setError('Las dos contraseñas no coinciden.'); return; }
    void act(async () => {
      try {
        await setAccountRecoveryPassword(db, password);
        await reload();
        await auth.refreshCloudIdentity();
        setSuccess('Contraseña guardada en tu cuenta. No se guardó en EMAÚS ni se añadió a los recuerdos.');
      } finally { setPassword(''); setConfirm(''); }
    });
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={s.back}>
          <Ionicons name="chevron-back" size={23} color={colors.navy} />
          <Text style={s.backText}>Para mí</Text>
        </Pressable>
        <EditorialHero compact variant="settings" title="Proteger mi cuenta" subtitle="Tus recuerdos merecen un acceso recuperable. Vincular tu correo es opcional." />
        <View style={s.card}>
          <Ionicons name="shield-checkmark-outline" size={29} color={colors.navy} />
          <Text style={s.heading}>Tu identidad</Text>
          <Text style={s.body}>
            {account?.confirmed
              ? 'Correo confirmado en la identidad actual. Puedes establecer una contraseña de acceso.'
              : account?.anonymous
                ? 'Tu cuenta es anónima. Si pierdes este teléfono antes de vincularla, quizá no puedas recuperar los recuerdos de la nube.'
                : 'Verificando la conexión y la identidad del propietario…'}
          </Text>
          {account?.confirmed && account.email ? <Text style={s.email}>{account.email}</Text> : null}
          <Text style={s.warning}>
            Una cuenta vinculada no garantiza por sí sola la recuperación completa de fotografías y audios; EMAÚS seguirá verificando ese respaldo por separado.
          </Text>
        </View>
        {account?.anonymous && (
          <View style={s.card}>
            <Text style={s.heading}>1. Confirmar mi correo</Text>
            <Text style={s.label}>Correo personal que puedas consultar</Text>
            <TextInput value={email} onChangeText={setEmail} style={s.input}
              placeholder="correo@ejemplo.com" autoCapitalize="none" autoCorrect={false}
              keyboardType="email-address" textContentType="emailAddress" accessibilityLabel="Correo para recuperar mi cuenta" />
            <PrimaryButton label={working ? 'Verificando…' : 'Enviar verificación'} disabled={working}
              onPress={request} />
            <Pressable onPress={() => setShowCode((value) => !value)}
              accessibilityRole="button" style={s.inlineButton}>
              <Text style={s.linkText}>Ya recibí un código de verificación</Text>
            </Pressable>
            {showCode && <>
              <Text style={s.label}>Código de seis cifras enviado al correo</Text>
              <TextInput value={code} onChangeText={setCode} keyboardType="number-pad"
                maxLength={6} style={s.input} accessibilityLabel="Código para verificar correo" />
              <PrimaryButton label="Confirmar código" disabled={working || code.length !== 6}
                onPress={verify} />
            </>}
          </View>
        )}
        {account?.confirmed && (
          <View style={s.card}>
            <Text style={s.heading}>2. Contraseña de recuperación</Text>
            <Text style={s.body}>
              Usa al menos 12 caracteres. No compartas la contraseña y consérvala en un gestor de contraseñas.
            </Text>
            <Text style={s.label}>Contraseña</Text>
            <TextInput value={password} onChangeText={setPassword} secureTextEntry
              textContentType="newPassword" autoCapitalize="none"
              style={s.input} accessibilityLabel="Contraseña de recuperación" />
            <Text style={s.label}>Repetir contraseña</Text>
            <TextInput value={confirm} onChangeText={setConfirm} secureTextEntry
              textContentType="newPassword" autoCapitalize="none"
              style={s.input} accessibilityLabel="Confirmar contraseña de recuperación" />
            <PrimaryButton label={working ? 'Guardando…' : 'Guardar contraseña'}
              disabled={working || !password || !confirm} onPress={savePassword} />
          </View>
        )}
        <View style={s.card}>
          <Text style={s.heading}>Control de tus datos</Text>
          <Text style={s.body}>
            Consulta cómo se protege tu información y cómo solicitar la eliminación
            de tu cuenta y de los datos asociados. Estas solicitudes requieren verificar
            tu identidad para no borrar recuerdos de otra persona.
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL('https://emaus-privacidad.vercel.app/privacidad/')
              .catch(() => setError('No fue posible abrir la política de privacidad.'))}
            style={s.inlineButton}>
            <Text style={s.linkText}>Leer política de privacidad</Text>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL('https://emaus-privacidad.vercel.app/eliminar-cuenta/')
              .catch(() => setError('No fue posible abrir la solicitud de eliminación.'))}
            style={s.inlineButton}>
            <Text style={s.linkText}>Solicitar eliminación de mi cuenta y datos</Text>
          </Pressable>
        </View>
        {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
        {success ? <Text accessibilityRole="text" style={s.success}>{success}</Text> : null}
        <Text style={s.disclaimer}>
          Nunca cierres sesión ni borres la aplicación para probar la recuperación de tus recuerdos.
          La restauración se verificará con perfiles de ensayo separados.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  page: { padding: 19, paddingBottom: 52, gap: 15 },
  back: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 5 },
  backText: { color: colors.navy, fontFamily: fonts.bodySemibold, fontSize: 14 },
  title: { color: colors.navyDeep, fontFamily: fonts.display, fontSize: 36, lineHeight: 43 },
  intro: { color: colors.inkSoft, fontFamily: fonts.body, fontSize: 14, lineHeight: 22 },
  card: { backgroundColor: colors.creamElevated, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius.lg, padding: 17, gap: 12 },
  heading: { color: colors.navyDeep, fontFamily: fonts.heading, fontSize: 25, lineHeight: 29 },
  body: { color: colors.inkSoft, fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  label: { color: colors.navy, fontFamily: fonts.bodySemibold, fontSize: 13 },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1,
    borderRadius: 12, minHeight: 50, paddingHorizontal: 13, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  email: { color: colors.navyDeep, fontFamily: fonts.bodyBold, fontSize: 14 },
  warning: { color: colors.danger, fontFamily: fonts.bodySemibold, fontSize: 12, lineHeight: 18 },
  inlineButton: { paddingVertical: 11, alignSelf: 'flex-start' },
  linkText: { color: colors.navy, textDecorationLine: 'underline', fontFamily: fonts.bodySemibold, fontSize: 13 },
  error: { color: colors.danger, fontFamily: fonts.bodySemibold, fontSize: 13, lineHeight: 20 },
  success: { color: colors.hope, fontFamily: fonts.bodySemibold, fontSize: 13, lineHeight: 20 },
  disclaimer: { color: colors.inkSoft, fontFamily: fonts.body, fontSize: 12, lineHeight: 19 },
});
