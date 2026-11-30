import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import EmailWorkspace, { type EmailAccount } from '@/components/email-canvas/EmailWorkspace';
import { fromGmailThread, withGmailDetail } from '@/components/email-canvas/liveGmail';
import type { CanvasMail } from '@/components/email-canvas/mailModel';
import { useAuthFetch } from '@/lib/authenticatedFetch';
import { useSupabase } from '@/providers';
import type { MailDetail, MailThread } from '@/types/mail';

const PAGE_SIZE = 25;
type MailAccount = { provider: string; email: string; displayName?: string; status: string };
type Mailbox = { account?: EmailAccount; messages: CanvasMail[]; status: string };

function GmailWorkspace() {
  const { authenticatedFetch } = useAuthFetch();
  const [revision, setRevision] = useState(0);
  const [mailbox, setMailbox] = useState<Mailbox>({ messages: [], status: 'Loading Gmail…' });

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal, cache: 'no-store' as const };
    async function loadMailbox() {
      setMailbox(previous => ({ ...previous, status: previous.account ? 'Refreshing Gmail…' : 'Loading Gmail…' }));
      try {
        const accountResponse = await authenticatedFetch('/api/mail/accounts', options);
        if (!accountResponse.ok) throw new Error('Mailbox accounts are unavailable');
        const { accounts } = await accountResponse.json() as { accounts: MailAccount[] };
        const google = accounts.find(item => ['GOOGLE', 'GMAIL'].includes(item.provider) && item.status === 'ACTIVE' && item.email);
        if (request.signal.aborted) return;
        if (!google) {
          setMailbox({ messages: [], status: 'Gmail is not connected for this suite. Open Mailboxes & setup to connect it.' });
          return;
        }

        const account = { id: 'gmail', name: google.displayName || 'Gmail', email: google.email, provider: 'GOOGLE' };
        const query = new URLSearchParams({ account: account.email, limit: String(PAGE_SIZE), attachmentSummaries: '1' });
        const threadResponse = await authenticatedFetch(`/api/mail/threads?${query}`, options);
        if (!threadResponse.ok) throw new Error('Gmail threads are unavailable');
        const { provider, threads } = await threadResponse.json() as { provider: string | null; threads: MailThread[] };
        if (request.signal.aborted) return;
        if (provider !== 'google') {
          setMailbox({ messages: [], status: 'The Gmail connection is unavailable. Check Mailboxes & setup.' });
          return;
        }

        setMailbox({ account, messages: threads.map(fromGmailThread), status: '' });
      } catch {
        if (!request.signal.aborted) {
          setMailbox(previous => ({ ...previous, status: 'Gmail could not be loaded. Try Refresh mailbox or check Mailboxes & setup.' }));
        }
      }
    }
    void loadMailbox();
    return () => request.abort();
  }, [authenticatedFetch, revision]);

  const loadDetail = useCallback(async (mail: CanvasMail) => {
    if (!mailbox.account) return mail;
    const query = new URLSearchParams({ account: mailbox.account.email });
    const response = await authenticatedFetch(`/api/mail/threads/${encodeURIComponent(mail.id)}?${query}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('The Gmail conversation could not be loaded');
    return withGmailDetail(mail, await response.json() as MailDetail);
  }, [authenticatedFetch, mailbox.account]);

  return <EmailWorkspace demo={false} emailSource="gmail"
    accounts={mailbox.account ? [mailbox.account] : []} messages={mailbox.messages} status={mailbox.status}
    onRefresh={() => setRevision(previous => previous + 1)} loadDetail={loadDetail}/>;
}

export default function LiveGmailEmail() {
  const { isLoading, session, suiteId } = useSupabase();
  const { source } = useLocalSearchParams<{ source?: string }>();
  if (Platform.OS !== 'web') return <Redirect href="/(tabs)/inbox"/>;
  if (isLoading || (session && !suiteId)) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#090b0d' }}>
    <ActivityIndicator color="#ffda86" accessibilityLabel="Loading mailbox access"/>
  </View>;
  if (!session) return <Redirect href="/login"/>;
  if (source === 'sample') return <EmailWorkspace emailSource="sample"/>;
  return <GmailWorkspace key={`${session.user.id}:${suiteId}`}/>;
}
