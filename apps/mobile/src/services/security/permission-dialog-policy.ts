/** Contrato de bloqueo: la app se cierra al salir realmente al fondo.
 * Android puede emitir active -> inactive -> background; inactive no puede
 * hacer que se omita el bloqueo. Un permiso nativo es una excepción protegida.
 */
type Transition = {
  biometricEnabled: boolean;
  wasNotBackground: boolean;
  isBackground: boolean;
  permissionDialogOpen: boolean;
};

export function shouldLockAfterTransition(transition: Transition): boolean {
  return (
    transition.biometricEnabled &&
    transition.wasNotBackground &&
    transition.isBackground &&
    !transition.permissionDialogOpen
  );
}

/** Un 'blur' de Android NO equivale a salir de EMAÚS: puede ser la
 * cortina de notificaciones. La biometría se exige únicamente al regresar
 * de un verdadero 'background' (o al abrir la aplicación con bloqueo activo).
 */
