import { useState } from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { colors, fonts, radius } from '@/design/tokens';
import { getActiveJourneySummary } from '@/data/repositories/journey-repository';
import { useAuthIdentity } from '@/services/auth/auth-provider';
import { recoverExistingAccount, type RecoveryReport, type RecoveryProgress } from '@/services/auth/recovery-service';

export default function RestoreExistingAccountScreen() {
  const db = useSQLiteContext();
  const identity = useAuthIdentity();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState<RecoveryProgress | null>(null);
  const [report, setReport] = useState<RecoveryReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function recover() {
    if (working) return;
    setWorking(true);
    setError(null);
    setReport(null);
    try {
      const result = await recoverExistingAccount(db, email, password, setProgress);
      setReport(result);
      await identity.refreshCloudIdentity();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message :
          'No se pudo terminar la recuperación. Tus datos locales no se borraron.'
      );
      // La sesión puede haber cambiado; mostrar la identidad efectiva en UI.
      await identity.refreshCloudIdentity();
    } finally {
      setWorking(false);
      setPassword('');
    }
  }

  async function openRecoveredJourney() {
    const journey = await getActiveJourneySummary(db);
    router.replace(journey ? '/today' : '/');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={21} color={colors.navy} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <View style={styles.hero}>
          <Ionicons name="cloud-download-outline" size={35} color={colors.navy} />
          <Text style={styles.title}>Recuperar mi camino</Text>
          <Text style={styles.description}>
            Si ya protegiste tu cuenta con un correo confirmado y una contraseña,
            aquí puedes recuperar tus recuerdos en un teléfono nuevo.
          </Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Acceso a mi cuenta</Text>
          <Text style={styles.label}>Correo de la cuenta original</Text>
          <TextInput
            value={email} onChangeText={setEmail} autoCapitalize="none"
            autoCorrect={false} keyboardType="email-address"
            textContentType="emailAddress" style={styles.input}
            accessibilityLabel="Correo de mi cuenta original"
            placeholder="correo@ejemplo.com"
          />
          <Text style={styles.label}>Contraseña de recuperación</Text>
          <TextInput
            value={password} onChangeText={setPassword}
            secureTextEntry textContentType="password"
            autoCapitalize="none" style={styles.input}
            accessibilityLabel="Contraseña de recuperación"
            placeholder="Tu contraseña"
          />
          <Text style={styles.explain}>
            Por seguridad, si este teléfono ya contiene recuerdos de otra persona
            o un camino iniciado, la recuperación desde otra cuenta se bloqueará.
            Nunca borraremos ni mezclaremos los datos para continuar.
          </Text>
          <PrimaryButton
            label={working ? 'Recuperando con seguridad…' : 'Recuperar mis recuerdos'}
            disabled={working || !email.trim() || !password}
            onPress={() => { void recover(); }}
          />
        </View>

        {progress && (
          <View style={styles.status} accessibilityLiveRegion="polite">
            <Text style={styles.statusText}>{progress.message}</Text>
            {progress.phase === 'media' && (
              <Text style={styles.statusDetail}>
                Archivos procesados: {progress.processed} de {progress.total}
              </Text>
            )}
          </View>
        )}
        {error && (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.statusDetail}>
              Puedes reintentar con la misma cuenta. No desinstales EMAÚS ni borres
              los datos para resolver este error.
            </Text>
          </View>
        )}
        {report && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {report.complete ? 'Recuperación verificada' : 'Recuperación con pendientes'}
            </Text>
            <Text style={styles.summary}>
              Registros de la nube comprobados: {report.localRecordsFound} de {report.cloudRecordsExpected}.
              {'\n'}Registros descargados en este intento: {report.records}.
              {'\n'}Fotografías y audios recuperados: {report.mediaRestored} de {report.mediaTotal}.
              {'\n'}Archivos verificados por SHA-256: {report.sha256Verified}.
              {'\n'}Archivos históricos sin huella: {report.historicalUnverified}.
              {'\n'}Archivos pendientes: {report.failedMediaIds.length}.
              {'\n'}Grupos de registros pendientes: {report.unverifiedTables.length}.
            </Text>
            {!report.complete && (
              <Text style={styles.warning}>
                Algunos recuerdos aún no pueden certificarse íntegramente.
                Conservamos lo recuperado y puedes reintentar sin borrar nada.
              </Text>
            )}
            <PrimaryButton label="Continuar mi camino"
              onPress={() => { void openRecoveredJourney(); }} />
          </View>
        )}
        <Text style={styles.footer}>
          EMAÚS nunca te pedirá contraseñas por mensajes ni accederá a los
          recuerdos de otras cuentas. La recuperación requiere conexión.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 20, paddingBottom: 50, gap: 17 },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 45, gap: 5 },
  backText: { color: colors.navy, fontFamily: fonts.bodySemibold, fontSize: 15 },
  hero: { alignItems: 'center', gap: 12, paddingVertical: 10 },
  title: { color: colors.navyDeep, fontFamily: fonts.display, fontSize: 36, textAlign: 'center' },
  description: { color: colors.inkSoft, fontFamily: fonts.body, fontSize: 15, lineHeight: 24, textAlign: 'center' },
  card: { backgroundColor: colors.creamElevated, borderColor: colors.line,
    borderWidth: 1, borderRadius: radius.lg, padding: 18, gap: 12 },
  cardTitle: { color: colors.navyDeep, fontFamily: fonts.heading, fontSize: 24 },
  label: { color: colors.navyDeep, fontFamily: fonts.bodySemibold, fontSize: 14 },
  input: { minHeight: 52, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.white, color: colors.ink, borderRadius: 12,
    fontFamily: fonts.body, fontSize: 15, paddingHorizontal: 12 },
  explain: { color: colors.inkSoft, fontFamily: fonts.body, fontSize: 13, lineHeight: 21 },
  status: { padding: 14, borderRadius: 13, backgroundColor: colors.creamElevated },
  statusText: { fontFamily: fonts.bodySemibold, color: colors.navy, fontSize: 14 },
  statusDetail: { fontFamily: fonts.body, color: colors.inkSoft, fontSize: 12, lineHeight: 19 },
  errorBox: { padding: 14, borderRadius: 13, borderColor: colors.danger, borderWidth: 1, gap: 9 },
  errorText: { fontFamily: fonts.bodySemibold, color: colors.danger, fontSize: 14, lineHeight: 21 },
  summary: { fontFamily: fonts.body, color: colors.ink, fontSize: 14, lineHeight: 25 },
  warning: { fontFamily: fonts.bodySemibold, color: colors.danger, fontSize: 13, lineHeight: 21 },
  footer: { fontFamily: fonts.body, color: colors.inkSoft, fontSize: 12, lineHeight: 20, textAlign: 'center' },
});
