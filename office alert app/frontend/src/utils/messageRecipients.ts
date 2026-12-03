export const MAX_MESSAGE_RECIPIENTS = 20;

const EMAIL_PATTERN = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

export function parseMessageRecipients(input: string): {
  recipients: string[];
  invalidAddresses: string[];
} {
  const recipients = Array.from(
    new Set(
      input
        .split(/[,\s;]+/)
        .map((address) => address.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  return {
    recipients,
    invalidAddresses: recipients.filter((address) => !EMAIL_PATTERN.test(address)),
  };
}
