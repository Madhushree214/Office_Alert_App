import { describe, expect, it } from 'vitest';
import { getFirestoreActionErrorMessage } from './firestoreErrors';

describe('getFirestoreActionErrorMessage', () => {
  it('explains that quota errors prevent saving', () => {
    expect(
      getFirestoreActionErrorMessage(new Error('Quota exceeded.'), 'Try again.')
    ).toContain('this change was not saved');
  });

  it('preserves ordinary Firestore error details', () => {
    expect(
      getFirestoreActionErrorMessage(new Error('Permission denied.'), 'Try again.')
    ).toBe('Permission denied.');
  });

  it('uses the fallback for non-Error values', () => {
    expect(getFirestoreActionErrorMessage(null, 'Try again.')).toBe('Try again.');
  });
});
