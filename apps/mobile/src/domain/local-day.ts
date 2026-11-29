/**
 * Hora civil del dispositivo: un estado emocional registrado ayer no debe
 * presentarse automáticamente como «cómo estás hoy».
 * La fecha guardada es UTC ISO; la presentación usa el huso local del usuario.
 */
export function isCurrentLocalDay(timestamp: string, now: Date = new Date()): boolean {
  const event = new Date(timestamp);
  if (!Number.isFinite(event.getTime()) || !Number.isFinite(now.getTime())) return false;
  return (
    event.getFullYear() === now.getFullYear() &&
    event.getMonth() === now.getMonth() &&
    event.getDate() === now.getDate()
  );
}
