import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { useSQLiteContext } from 'expo-sqlite';
import { AppState, Platform } from 'react-native';

import {
  getSecurityPreferences,
  setBiometricLock as persistBiometricLock,
  setProtectScreenCapture as persistProtectScreenCapture,
} from '@/data/repositories/security-repository';

import { createAndroidCapturePolicy } from './android-capture-policy';
import { shouldLockAfterTransition } from './permission-dialog-policy';

type SecurityActionResult = {
  ok: boolean;
  message: string | null;
};

type SecurityContextValue = {
  isReady: boolean;
  initializationFailed: boolean;
  retryInitialization: () => void;
  isLocked: boolean;
  biometricLock: boolean;
  protectScreenCapture: boolean;
  unlock: () => Promise<SecurityActionResult>;
  setBiometricLock: (enabled: boolean) => Promise<SecurityActionResult>;
  setProtectScreenCapture: (enabled: boolean) => Promise<SecurityActionResult>;
  runWithPermissionDialog: <T>(request: () => Promise<T>) => Promise<T>;
};

const SCREEN_CAPTURE_KEY = 'emaus-security';

const SecurityContext = createContext<SecurityContextValue>({
  isReady: false,
  initializationFailed: false,
  retryInitialization: () => {},
  isLocked: false,
  biometricLock: false,
  protectScreenCapture: false,
  unlock: async () => ({ ok: false, message: null }),
  setBiometricLock: async () => ({ ok: false, message: null }),
  setProtectScreenCapture: async () => ({ ok: false, message: null }),
  runWithPermissionDialog: async (request) => request(),
});

async function authenticateDevice(): Promise<SecurityActionResult> {
  if (Platform.OS === 'web') {
    return {
      ok: false,
      message: 'El bloqueo del dispositivo no está disponible en la versión web.',
    };
  }

  const [hasHardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);

  if (!hasHardware || !enrolled) {
    return {
      ok: false,
      message:
        'Este dispositivo no tiene biometría registrada. Configúrala primero en los ajustes del sistema.',
    };
  }

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Desbloquear EMAÚS',
    promptSubtitle: 'Protege tus recuerdos y datos privados',
    cancelLabel: 'Cancelar',
    fallbackLabel: 'Usar código del dispositivo',
    disableDeviceFallback: false,
    biometricsSecurityLevel: 'strong',
  });

  if (!result.success) {
    return {
      ok: false,
      message:
        result.error === 'user_cancel' || result.error === 'system_cancel'
          ? 'Autenticación cancelada.'
          : 'No fue posible verificar tu identidad.',
    };
  }

  return { ok: true, message: null };
}

export function SecurityProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [isReady, setIsReady] = useState(false);
  const [initializationFailed, setInitializationFailed] = useState(false);
  const [initializationAttempt, setInitializationAttempt] = useState(0);
  const retryInitialization = useCallback(() => { setInitializationFailed(false); setInitializationAttempt((value) => value + 1); }, []);
  const [isLocked, setIsLocked] = useState(false);
  const [biometricLock, setBiometricLockState] = useState(false);
  const [protectScreenCapture, setProtectScreenCaptureState] = useState(false);
  const appStateRef = useRef(AppState.currentState);
  const captureDesiredRef = useRef(false);
  const permissionDialogDepthRef = useRef(0);
  const permissionBackgroundRef = useRef(false);
  const androidCapturePolicy = useMemo(
    () => createAndroidCapturePolicy({
      prevent: (key) => ScreenCapture.preventScreenCaptureAsync(key),
      allow: (key) => ScreenCapture.allowScreenCaptureAsync(key),
    }),
    []
  );

  useEffect(() => {
    let active = true;

    getSecurityPreferences(db)
      .then(async (preferences) => {
        if (!active) return;

        setBiometricLockState(preferences.biometricLock);
        setProtectScreenCaptureState(preferences.protectScreenCapture);
        setIsLocked(preferences.biometricLock);
        setIsReady(true);
      })
      .catch(() => { if (active) { setIsLocked(true); setInitializationFailed(true); } });

    return () => {
      active = false;
    };
  }, [db, initializationAttempt]);

  useEffect(() => {
    if (!isReady || Platform.OS === 'web') return;
    captureDesiredRef.current = protectScreenCapture || isLocked;

    async function applyCapturePolicy() {
      try {
        if (Platform.OS === 'android') {
          // Renueva la clave nativa sin liberar la anterior hasta asegurar FLAG_SECURE.
          await androidCapturePolicy.setProtected(captureDesiredRef.current);
        } else if (protectScreenCapture || isLocked) {
          await ScreenCapture.preventScreenCaptureAsync(SCREEN_CAPTURE_KEY);
        } else {
          await ScreenCapture.allowScreenCaptureAsync(SCREEN_CAPTURE_KEY);
        }

        if (Platform.OS === 'ios') {
          if (biometricLock || protectScreenCapture) {
            await ScreenCapture.enableAppSwitcherProtectionAsync(1);
          } else {
            await ScreenCapture.disableAppSwitcherProtectionAsync();
          }
        }
      } catch (error) {
        // El error debe ser visible en logs sin impedir la apertura ni ocultar el fallo.
        console.warn('EMAÚS: no se pudo aplicar la protección de capturas.', error);
      }
    }

    void applyCapturePolicy();
  }, [androidCapturePolicy, biometricLock, isLocked, isReady, protectScreenCapture]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previous = appStateRef.current;
      appStateRef.current = nextState;

      const permissionDialogOpen = permissionDialogDepthRef.current > 0;
      if (permissionDialogOpen && previous !== 'background' && nextState === 'background') {
        permissionBackgroundRef.current = true;
      }
      if (shouldLockAfterTransition({
        biometricEnabled: biometricLock,
        wasNotBackground: previous !== 'background',
        isBackground: nextState === 'background',
        permissionDialogOpen,
      })) {
        setIsLocked(true);
      }
      if (nextState === 'active') {
        permissionBackgroundRef.current = false;
      }

      // HONOR/Android puede recrear la ventana y perder FLAG_SECURE en reanudación.
      // Una nueva clave fuerza de nuevo la llamada nativa (mismo key es no-op).
      if (nextState === 'active' && Platform.OS === 'android' && captureDesiredRef.current) {
        void androidCapturePolicy.setProtected(true).catch((error) => {
          console.warn('EMAÚS: no se pudo restaurar FLAG_SECURE.', error);
        });
      }
    });

    // Android emite 'blur' al bajar las notificaciones, aunque EMAÚS siga
    // en primer plano. Solo un cambio real a 'background' puede bloquearla.
    return () => {
      subscription.remove();
    };
  }, [androidCapturePolicy, biometricLock]);

  const runWithPermissionDialog = useCallback(async <T,>(request: () => Promise<T>): Promise<T> => {
    permissionDialogDepthRef.current += 1;
    try {
      return await request();
    } finally {
      permissionDialogDepthRef.current -= 1;
      // Si el usuario salió realmente de EMAÚS durante el permiso, se bloquea.
      // Una interrupción fugaz del diálogo NO debe destruir el grabador.
      if (permissionDialogDepthRef.current === 0 && permissionBackgroundRef.current) {
        setTimeout(() => {
          if (AppState.currentState !== 'active' && biometricLock) setIsLocked(true);
          permissionBackgroundRef.current = false;
        }, 400);
      }
    }
  }, [biometricLock]);

  const unlock = useCallback(async () => {
    if (!biometricLock) {
      setIsLocked(false);
      return { ok: true, message: null };
    }

    const result = await authenticateDevice();

    if (result.ok) {
      setIsLocked(false);
    }

    return result;
  }, [biometricLock]);

  const setBiometricLock = useCallback(
    async (enabled: boolean): Promise<SecurityActionResult> => {
      if (enabled === biometricLock) {
        return { ok: true, message: null };
      }

      const result = await runWithPermissionDialog(authenticateDevice);
      if (!result.ok) return result;

      await persistBiometricLock(db, enabled);
      setBiometricLockState(enabled);
      setIsLocked(false);

      return { ok: true, message: null };
    },
    [biometricLock, db, runWithPermissionDialog]
  );

  const setProtectScreenCapture = useCallback(
    async (enabled: boolean): Promise<SecurityActionResult> => {
      if (Platform.OS === 'web') {
        return {
          ok: false,
          message: 'La protección de capturas no está disponible en la versión web.',
        };
      }

      await persistProtectScreenCapture(db, enabled);
      setProtectScreenCaptureState(enabled);

      return { ok: true, message: null };
    },
    [db]
  );

  const value = useMemo<SecurityContextValue>(
    () => ({
      isReady,
      initializationFailed,
      retryInitialization,
      isLocked,
      biometricLock,
      protectScreenCapture,
      unlock,
      setBiometricLock,
      setProtectScreenCapture,
      runWithPermissionDialog,
    }),
    [
      biometricLock,
      isLocked,
      isReady,
      initializationFailed,
      retryInitialization,
      protectScreenCapture,
      setBiometricLock,
      setProtectScreenCapture,
      runWithPermissionDialog,
      unlock,
    ]
  );

  return (
    <SecurityContext.Provider value={value}>
      {children}
    </SecurityContext.Provider>
  );
}

export function useSecurity() {
  return useContext(SecurityContext);
}
