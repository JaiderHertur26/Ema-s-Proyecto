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
import { AppState, Platform } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { attachRemoteUserId } from '@/data/repositories/profile-repository';

import {
  ensureCloudIdentity,
  type CloudIdentityResult,
} from './auth-service';
import { getSupabaseClient } from './supabase-client';

type AuthContextValue = CloudIdentityResult & {
  isReady: boolean;
  refreshCloudIdentity: () => Promise<CloudIdentityResult>;
};

const initialState: AuthContextValue = {
  isReady: false,
  status: 'local_only',
  remoteUserId: null,
  message: null,
  refreshCloudIdentity: async () => ({ status: 'local_only', remoteUserId: null, message: null }),
};

const AuthContext = createContext<AuthContextValue>(initialState);

export function AuthProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [identity, setIdentity] = useState<CloudIdentityResult>({
    status: 'local_only',
    remoteUserId: null,
    message: null,
  });
  const [isReady, setIsReady] = useState(false);

  const inFlight = useRef<Promise<CloudIdentityResult> | null>(null);

  const refreshCloudIdentity = useCallback(() => {
    if (inFlight.current) return inFlight.current;
    const task = (async (): Promise<CloudIdentityResult> => {
      let result: CloudIdentityResult;
      try {
        result = await ensureCloudIdentity(db);
      } catch {
        result = {
          status: 'local_only',
          remoteUserId: null,
          message: 'No pudimos comprobar tu cuenta.',
        };
      }
      setIdentity(result);
      setIsReady(true);
      return result;
    })();
    inFlight.current = task;
    void task.finally(() => {
      if (inFlight.current === task) inFlight.current = null;
    });
    return task;
  }, [db]);

  useEffect(() => {
    void refreshCloudIdentity();
  }, [refreshCloudIdentity]);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) return;

      const user = session.user;

      attachRemoteUserId(db, user.id)
        .then((result) => {
          if (result === 'conflict') {
            setIdentity({
              status: 'identity_conflict',
              remoteUserId: null,
              message:
                'La sesión recibida no coincide con la identidad que ya pertenece a este perfil.',
            });
            return;
          }

          setIdentity({
            status: user.is_anonymous === true ? 'anonymous' : 'permanent',
            remoteUserId: user.id,
            message: null,
          });
        })
        .catch(() => {
          // Un fallo al asociar la sesión no debe aparentar un respaldo seguro.
          // Conservar los datos locales y bloquear la sincronización remota.
          setIdentity({
            status: 'local_only',
            remoteUserId: null,
            message:
              'No fue posible verificar la identidad de este dispositivo. Tus recuerdos locales siguen guardados; comprueba la conexión antes de respaldar.',
          });
        });
    });

    return () => subscription.unsubscribe();
  }, [db]);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || Platform.OS === 'web') return;

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        client.auth.startAutoRefresh();
        void refreshCloudIdentity();
      } else {
        client.auth.stopAutoRefresh();
      }
    });

    return () => {
      subscription.remove();
      client.auth.stopAutoRefresh();
    };
  }, [refreshCloudIdentity]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...identity,
      isReady,
      refreshCloudIdentity,
    }),
    [identity, isReady, refreshCloudIdentity]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthIdentity() {
  return useContext(AuthContext);
}
