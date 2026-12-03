import React, { useEffect, useState } from 'react';
import { addDoc, collection, doc, getDoc, setDoc } from 'firebase/firestore';
import { ChevronDown, Mail, Plus, Send, Trash2 } from 'lucide-react';
import { db } from '../../services/firebase';
import { getFirestoreActionErrorMessage } from '../../utils/firestoreErrors';
import {
  MAX_MESSAGE_RECIPIENTS,
  parseMessageRecipients,
} from '../../utils/messageRecipients';

const DEFAULT_RECIPIENTS = [
  'gmadhushree214@gmail.com',
  'manuprinceofficial@gmail.com',
];

interface SendMessagesViewProps {
  userId: string;
}

export const SendMessagesView: React.FC<SendMessagesViewProps> = ({ userId }) => {
  const [recipientOptions, setRecipientOptions] = useState<string[]>(DEFAULT_RECIPIENTS);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [newRecipient, setNewRecipient] = useState('');
  const [message, setMessage] = useState('');
  const [isLoadingRecipients, setIsLoadingRecipients] = useState(true);
  const [isSavingRecipients, setIsSavingRecipients] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isRecipientMenuOpen, setIsRecipientMenuOpen] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendNotice, setSendNotice] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadRecipients = async () => {
      setIsLoadingRecipients(true);
      try {
        const recipientsRef = doc(db, 'users', userId, 'settings', 'messageRecipients');
        const snapshot = await getDoc(recipientsRef);
        if (!isMounted) return;

        if (!snapshot.exists()) {
          setRecipientOptions(DEFAULT_RECIPIENTS);
          return;
        }

        const savedEmails = snapshot.data().emails;
        if (!Array.isArray(savedEmails) || savedEmails.some((email) => typeof email !== 'string')) {
          throw new Error('The saved recipient list is invalid. Please contact the app administrator.');
        }

        const parsedEmails = parseMessageRecipients(savedEmails.join('\n'));
        if (parsedEmails.invalidAddresses.length > 0) {
          throw new Error('The saved recipient list contains an invalid email address.');
        }
        setRecipientOptions(parsedEmails.recipients);
      } catch (error) {
        if (isMounted) {
          setRecipientOptions(DEFAULT_RECIPIENTS);
          setSendError(
            getFirestoreActionErrorMessage(
              error,
              'Could not load the saved recipient list.'
            )
          );
        }
      } finally {
        if (isMounted) setIsLoadingRecipients(false);
      }
    };

    void loadRecipients();
    return () => {
      isMounted = false;
    };
  }, [userId]);

  const saveRecipientOptions = async (nextOptions: string[]) => {
    setIsSavingRecipients(true);
    setSendError(null);
    setSendNotice(null);
    try {
      await setDoc(
        doc(db, 'users', userId, 'settings', 'messageRecipients'),
        { emails: nextOptions, updatedAt: new Date().toISOString() }
      );
      setRecipientOptions(nextOptions);
      setSelectedRecipients((current) =>
        current.filter((email) => nextOptions.includes(email))
      );
      return true;
    } catch (error) {
      setSendError(
        getFirestoreActionErrorMessage(
          error,
          'Could not save the recipient list. Check your connection and try again.'
        )
      );
      return false;
    } finally {
      setIsSavingRecipients(false);
    }
  };

  const handleAddRecipient = async () => {
    setSendError(null);
    setSendNotice(null);
    const { recipients, invalidAddresses } = parseMessageRecipients(newRecipient);
    if (recipients.length === 0 || invalidAddresses.length > 0) {
      setSendError('Enter a valid email address to add.');
      return;
    }

    const nextOptions = Array.from(new Set([...recipientOptions, ...recipients]));
    if (nextOptions.length === recipientOptions.length) {
      setSendError('That email address is already in the recipient list.');
      return;
    }
    if (nextOptions.length > MAX_MESSAGE_RECIPIENTS) {
      setSendError(
        `Save no more than ${MAX_MESSAGE_RECIPIENTS} email addresses so they can all be selected for one message.`
      );
      return;
    }

    const saved = await saveRecipientOptions(nextOptions);
    if (saved) {
      const addedCount = nextOptions.length - recipientOptions.length;
      setNewRecipient('');
      setSendNotice(
        `${addedCount} email address${addedCount === 1 ? '' : 'es'} added to the list.`
      );
    }
  };

  const handleRemoveRecipient = async (email: string) => {
    const saved = await saveRecipientOptions(
      recipientOptions.filter((option) => option !== email)
    );
    if (saved) setSendNotice(`${email} removed from the recipient list.`);
  };

  const handleRecipientToggle = (email: string, isChecked: boolean) => {
    const nextRecipients = isChecked
      ? [...selectedRecipients, email]
      : selectedRecipients.filter((recipient) => recipient !== email);
    if (nextRecipients.length > MAX_MESSAGE_RECIPIENTS) {
      setSendError(`Choose no more than ${MAX_MESSAGE_RECIPIENTS} recipients per email.`);
      return;
    }
    setSendError(null);
    setSelectedRecipients(nextRecipients);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSendError(null);
    setSendNotice(null);

    if (selectedRecipients.length === 0) {
      setSendError('Choose at least one recipient from the To dropdown.');
      return;
    }
    if (selectedRecipients.length > MAX_MESSAGE_RECIPIENTS) {
      setSendError(`Choose no more than ${MAX_MESSAGE_RECIPIENTS} recipients per email.`);
      return;
    }
    if (!message.trim() || message.trim().length > 5000) {
      setSendError('Enter a message between 1 and 5,000 characters.');
      return;
    }

    setIsSending(true);
    try {
      await addDoc(collection(db, 'users', userId, 'outgoing_messages'), {
        recipients: selectedRecipients,
        body: message.trim(),
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      setSendNotice(
        `Message queued for ${selectedRecipients.length} recipient${selectedRecipients.length === 1 ? '' : 's'}. It will be emailed on the next mailer run.`
      );
      setMessage('');
    } catch (error) {
      setSendError(
        getFirestoreActionErrorMessage(
          error,
          'Could not queue this message. Check your connection and try again.'
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-indigo-100 p-2.5 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            <Mail className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Send Msgs</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Compose an email reminder for employees. This does not change any saved reminder dates.
            </p>
          </div>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        {sendError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {sendError}
          </p>
        )}
        {sendNotice && (
          <p
            role="status"
            aria-live="polite"
            className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            {sendNotice}
          </p>
        )}

        <div className="space-y-1.5">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">To</span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsRecipientMenuOpen((isOpen) => !isOpen)}
              aria-expanded={isRecipientMenuOpen}
              aria-controls="message-recipient-options"
              disabled={isLoadingRecipients || recipientOptions.length === 0}
              className="flex w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-left text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <span>
                {isLoadingRecipients
                  ? 'Loading saved emails…'
                  : recipientOptions.length === 0
                  ? 'Add an email below to begin'
                  : selectedRecipients.length === 0
                  ? 'Choose recipients'
                  : `${selectedRecipients.length} recipient${selectedRecipients.length === 1 ? '' : 's'} selected`}
              </span>
              <ChevronDown className="h-4 w-4" />
            </button>
            {isRecipientMenuOpen && recipientOptions.length > 0 && (
              <div
                id="message-recipient-options"
                className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border-b border-slate-100 px-2 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800">
                  <input
                    type="checkbox"
                    checked={
                      recipientOptions.length > 0 &&
                      recipientOptions.every((email) => selectedRecipients.includes(email))
                    }
                    onChange={(event) => {
                      if (
                        event.target.checked &&
                        recipientOptions.length > MAX_MESSAGE_RECIPIENTS
                      ) {
                        setSendError(
                          `Select all is limited to ${MAX_MESSAGE_RECIPIENTS} email addresses per message. Remove extra saved addresses first.`
                        );
                        return;
                      }
                      setSendError(null);
                      setSelectedRecipients(
                        event.target.checked ? recipientOptions : []
                      );
                    }}
                    aria-label="Select all recipient emails"
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Select all ({recipientOptions.length})</span>
                </label>
                {recipientOptions.map((email) => (
                  <label
                    key={email}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={selectedRecipients.includes(email)}
                      onChange={(event) => handleRecipientToggle(email, event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="min-w-0 flex-1 truncate">{email}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select up to {MAX_MESSAGE_RECIPIENTS} addresses. Recipients are hidden from one another.
          </p>
        </div>

        <details className="rounded-xl border border-slate-200 dark:border-slate-800">
          <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Manage saved emails ({recipientOptions.length})
          </summary>
          <div className="space-y-3 border-t border-slate-200 p-3 dark:border-slate-800">
            <div className="flex gap-2">
              <input
                type="text"
                value={newRecipient}
                onChange={(event) => setNewRecipient(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void handleAddRecipient();
                  }
                }}
                placeholder="employee@example.com"
                aria-label="New employee email"
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="button"
                onClick={() => void handleAddRecipient()}
                disabled={isSavingRecipients || isLoadingRecipients}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>
            {recipientOptions.length > 0 ? (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recipientOptions.map((email) => (
                  <li key={email} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate text-slate-600 dark:text-slate-300">{email}</span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveRecipient(email)}
                      disabled={isSavingRecipients}
                      aria-label={`Remove ${email}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No saved emails yet. Add an address to make it available in the To dropdown.
              </p>
            )}
          </div>
        </details>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Message
          </span>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={7}
            maxLength={5000}
            required
            placeholder="Write the reminder or message for your employees..."
            className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <span className="block text-right text-xs text-slate-500 dark:text-slate-400">
            {message.length}/5,000
          </span>
        </label>

        <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            The email subject will be blank. Emails are sent by the configured Office Alert mailer, usually within one minute.
          </p>
          <button
            type="submit"
            disabled={isSending || isLoadingRecipients || isSavingRecipients}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {isSending ? 'Queuing…' : 'Queue Email'}
          </button>
        </div>
      </form>
    </div>
  );
};
