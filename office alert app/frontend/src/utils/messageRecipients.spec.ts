import { describe, expect, it } from 'vitest';
import { parseMessageRecipients } from './messageRecipients';

describe('parseMessageRecipients', () => {
  it('splits addresses on common separators and removes case-insensitive duplicates', () => {
    expect(
      parseMessageRecipients(' Staff@example.com,staff@example.com\nother@example.com;')
    ).toEqual({
      recipients: ['staff@example.com', 'other@example.com'],
      invalidAddresses: [],
    });
  });

  it('returns malformed addresses for validation feedback', () => {
    expect(parseMessageRecipients('valid@example.com, not-an-email').invalidAddresses).toEqual([
      'not-an-email',
    ]);
  });

  it('returns no recipients for blank input', () => {
    expect(parseMessageRecipients(' \n; , ')).toEqual({
      recipients: [],
      invalidAddresses: [],
    });
  });
});
