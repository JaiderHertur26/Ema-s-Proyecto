/**
 * Reglas puras para proteger la identidad del propietario de los recuerdos.
 * No permitir unir o migrar datos de dos identidades mediante el cliente.
 */
export function normalizeRecoveryEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Escribe un correo válido para proteger la cuenta.');
  }
  return email;
}

export function assertSameOwner(
  localRemoteUserId: string | null,
  authenticatedUserId: string | null
) {
  if (!localRemoteUserId || !authenticatedUserId || localRemoteUserId !== authenticatedUserId) {
    throw new Error('La identidad de esta sesión no corresponde al propietario de los recuerdos. No se modificó ningún dato.');
  }
}

export function assertVerifiedEmail(
  user: {
    id: string;
    email?: string | null;
    email_confirmed_at?: string | null;
    is_anonymous?: boolean | null;
  },
  expectedUserId: string,
  expectedEmail?: string
) {
  assertSameOwner(expectedUserId, user.id);
  if (
    user.is_anonymous === true ||
    !user.email ||
    !user.email_confirmed_at ||
    (expectedEmail && user.email.toLowerCase() !== normalizeRecoveryEmail(expectedEmail))
  ) {
    throw new Error('El correo todavía no está verificado. Comprueba el mensaje de confirmación antes de continuar.');
  }
}

export function assertRecoveryPassword(password: string) {
  if (password.length < 12 || password.length > 128 || password.trim() !== password) {
    throw new Error('Elige una contraseña de 12 a 128 caracteres, sin espacios al inicio o al final.');
  }
}
