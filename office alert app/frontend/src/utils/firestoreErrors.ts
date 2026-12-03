export function getFirestoreActionErrorMessage(
  error: unknown,
  fallback: string
): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  const message = error instanceof Error ? error.message : '';

  if (
    code === 'resource-exhausted' ||
    code === 'quota-exceeded' ||
    /quota exceeded/i.test(message)
  ) {
    return 'Firestore daily quota is exhausted, so this change was not saved. Check Firebase Console > Firestore > Usage and try again after the daily quota resets.';
  }

  return message || fallback;
}
