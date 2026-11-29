import { useEffect } from 'react';
import { UsageTracker } from '@/services/metrics/usage-ui';
import {
  CormorantGaramond_500Medium,
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
  useFonts as useCormorantFonts,
} from '@expo-google-fonts/cormorant-garamond';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts as useInterFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { DatabaseProvider } from '@/data/database/database-provider';
import { colors } from '@/design/tokens';
import { AuthProvider } from '@/services/auth/auth-provider';
import { NotificationProvider } from '@/services/notifications/notification-provider';
import { AppSecurityGate } from '@/services/security/app-security-gate';
import { SecurityProvider } from '@/services/security/security-provider';
import { SyncProvider } from '@/services/sync/sync-provider';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [cormorantLoaded, cormorantError] = useCormorantFonts({
    CormorantGaramond_500Medium,
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
  });

  const [interLoaded, interError] = useInterFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const fontsReady = (cormorantLoaded || !!cormorantError) && (interLoaded || !!interError);

  useEffect(() => {
    if (fontsReady) {
      void SplashScreen.hideAsync();
    }
  }, [fontsReady]);

  if (!fontsReady) {
    return null;
  }

  return (
    <DatabaseProvider>
      <SecurityProvider>
        <NotificationProvider>
          <AuthProvider>
            <SyncProvider>
              <AppSecurityGate>
                <StatusBar style="dark" />
                <UsageTracker />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.cream },
                    animation: 'fade',
                  }}
                />
              </AppSecurityGate>
            </SyncProvider>
          </AuthProvider>
        </NotificationProvider>
      </SecurityProvider>
    </DatabaseProvider>
  );
}
