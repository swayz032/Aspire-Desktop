import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, TextInput, Switch, ActivityIndicator, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors } from '@/constants/tokens';
import { DesktopShell } from '@/components/desktop/DesktopShell';
import { InboxHubNavigation } from '@/components/inbox-hub/InboxHubNavigation';
import { inboxNavigationStyles } from '@/components/inbox-hub/inboxNavigationStyles';
import { magicBoardStyles } from '@/components/inbox-hub/magicBoardStyles';
import { mailApi, initMailApi, DomainSearchResult } from '@/lib/mailApi';
import { useAuthFetch } from '@/lib/authenticatedFetch';
import type { MailProvider, MailOnboardingState, OnboardingCheck, DnsPlanRecord, DomainMode, DnsCheckResult } from '@/types/mailbox';
import { PageErrorBoundary } from '@/components/PageErrorBoundary';
import { devError } from '@/lib/devLog';

const STEPS = ['Choose Provider', 'Configure', 'Verify', 'Enable Eli'];

const IS_OPERATOR = true;

function MailboxSetupShell({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'web') return <DesktopShell>{children}</DesktopShell>;
  return <div className="mb-app ih-app ih-setup-app">
    <style>{magicBoardStyles + inboxNavigationStyles}</style>
    <InboxHubNavigation current="setup"/>
    {children}
  </div>;
}

function MailboxSetupContent() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { authenticatedFetch } = useAuthFetch();

  // Wire authenticated fetch into mailApi — Law #3: all API calls must carry JWT
  useEffect(() => {
    initMailApi(authenticatedFetch);
  }, [authenticatedFetch]);

  const [jobId, setJobId] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [onboarding, setOnboarding] = useState<MailOnboardingState>({});
  const [loading, setLoading] = useState(false);
  const [domainInput, setDomainInput] = useState('');
  const [mailboxInput, setMailboxInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [domainMode, setDomainMode] = useState<DomainMode>('EXISTING_DOMAIN');
  const [completed, setCompleted] = useState(false);
  const [activatedEmail, setActivatedEmail] = useState('');
  const [checksRunning, setChecksRunning] = useState(false);
  const [dnsChecking, setDnsChecking] = useState(false);

  const [domainSearchQuery, setDomainSearchQuery] = useState('');
  const [domainSearchResults, setDomainSearchResults] = useState<DomainSearchResult[]>([]);
  const [domainSearching, setDomainSearching] = useState(false);
  const [selectedDomainResult, setSelectedDomainResult] = useState<DomainSearchResult | null>(null);
  const [purchaseStatus, setPurchaseStatus] = useState<string | null>(null);

  // Auto-run checks after Google OAuth return
  const autoRunChecksForGoogle = useCallback(async (jId: string) => {
    setChecksRunning(true);
    try {
      const data = await mailApi.runChecks(jId);
      setOnboarding(prev => ({ ...prev, checks: data.checks }));
      // If all checks pass, auto-advance to step 3 (Enable Eli)
      const allPassed = data.checks?.every((c: any) => c.status === 'PASS' || c.status === 'SKIP');
      if (allPassed) {
        setCurrentStep(3);
      }
    } catch (e) {
      devError('Auto-check failed:', e);
      // Non-fatal — user can still click "Run All Checks" manually
    }
    setChecksRunning(false);
  }, []);

  useEffect(() => {
    const savedJobId = typeof window !== 'undefined' ? sessionStorage.getItem('mailSetupJobId') : null;

    // Detect Google OAuth callback return FIRST — takes priority over resumeFromJob
    const isOAuthReturn = params.provider === 'google' && params.email;

    if (isOAuthReturn) {
      const email = params.email as string;
      setOnboarding(prev => ({
        ...prev,
        provider: 'GOOGLE' as MailProvider,
        oauthStatus: { connectedEmail: email, scopes: ['gmail.readonly', 'gmail.send', 'gmail.modify', 'gmail.labels'] },
        mailboxes: [{ email, displayName: 'Google Workspace' }],
      }));
      setCurrentStep(2);

      // Use saved jobId — do NOT call resumeFromJob (it would clobber our OAuth state)
      if (savedJobId) {
        setJobId(savedJobId);
        // Auto-run verification checks so user doesn't get stuck
        autoRunChecksForGoogle(savedJobId);
      }
      return; // Skip all other initialization — OAuth return is fully handled
    }

    // Handle OAuth error return
    if (params.error) {
      const errorMsg = String(params.error).replace(/_/g, ' ');
      setOnboarding(prev => ({ ...prev, lastError: errorMsg }));
      // Recover jobId so user can retry from step 1
      if (savedJobId) {
        setJobId(savedJobId);
        resumeFromJob(savedJobId);
      }
      return;
    }

    // Normal page load (no OAuth return) — resume from saved job
    if (savedJobId) {
      setJobId(savedJobId);
      resumeFromJob(savedJobId);
    }

    if (params.checkout === 'success' && params.orderId) {
      handleCheckoutReturn(params.orderId as string);
    } else if (params.checkout === 'cancelled') {
      setPurchaseStatus(null);
      setLoading(false);
    }

    // Handle step param from non-OAuth callback redirect
    if (params.step) {
      setCurrentStep(parseInt(params.step as string) || 0);
    }
  }, []);

  const resumeFromJob = async (jId: string) => {
    try {
      const job = await mailApi.getOnboarding(jId);
      setOnboarding(job);

      if (job.provider) setCurrentStep(1);
      if (job.dnsPlan || job.oauthStatus?.connectedEmail) setCurrentStep(2);
      if (job.checks?.length) setCurrentStep(2);
      if (job.eli) setCurrentStep(3);

      if (job.domain) setDomainInput(job.domain);
      if (job.mailboxes?.length) {
        const email = job.mailboxes[0].email;
        const parts = email.split('@');
        setMailboxInput(parts[0] || '');
        if (job.mailboxes[0].displayName) {
          setDisplayNameInput(job.mailboxes[0].displayName);
        }
      }
      if (job.domainMode) setDomainMode(job.domainMode);
      if (job.domainPurchase) {
        setPurchaseStatus(job.domainPurchase.status);
        if (job.domainPurchase.domain) {
          setSelectedDomainResult({ domain: job.domainPurchase.domain, available: true, tld: job.domainPurchase.domain.split('.').pop() || '' });
        }
      }

    } catch (e) {
      devError('Failed to resume job', e);
      sessionStorage.removeItem('mailSetupJobId');
      setJobId(null);
    }
  };

  const handleCheckoutReturn = async (orderId: string) => {
    // Legacy handler for any bookmark/refresh with checkout params — just resume job
    const savedJobId = typeof window !== 'undefined' ? sessionStorage.getItem('mailSetupJobId') : null;
    if (savedJobId) {
      setJobId(savedJobId);
      await resumeFromJob(savedJobId);
    }
  };

  const handleSelectProvider = async (provider: MailProvider) => {
    setLoading(true);
    try {
      const result = await mailApi.startOnboarding(provider);
      const newJobId = result.jobId;
      setJobId(newJobId);
      setOnboarding(prev => ({ ...prev, ...result, provider }));
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('mailSetupJobId', newJobId);
      }
      setCurrentStep(1);
    } catch (e) { devError(e); }
    setLoading(false);
  };

  const handleSaveDomain = async () => {
    if (!jobId || !domainInput.trim()) return;
    setLoading(true);
    try {
      const mb = mailboxInput.trim() || 'hello';
      const dn = displayNameInput.trim() || 'Business Email';
      const result = await mailApi.generateDnsPlan(jobId, domainInput.trim(), mb, dn, domainMode);
      setOnboarding(prev => ({
        ...prev,
        domain: domainInput.trim(),
        domainMode,
        dnsPlan: result.dnsPlan,
        mailboxes: [{ email: `${mb}@${domainInput.trim()}`, displayName: dn }],
      }));
      setCurrentStep(2);
    } catch (e) { devError(e); }
    setLoading(false);
  };

  const handleCheckDns = async () => {
    if (!jobId) return;
    setDnsChecking(true);
    try {
      const result = await mailApi.checkDns(jobId);
      setOnboarding(prev => ({ ...prev, dnsStatus: result.dnsStatus }));
    } catch (e) { devError(e); }
    setDnsChecking(false);
  };

  const handleSearchDomains = async () => {
    if (!domainSearchQuery.trim()) return;
    setDomainSearching(true);
    try {
      const result = await mailApi.searchDomains(domainSearchQuery.trim());
      setDomainSearchResults(result.results || []);
    } catch (e) { devError(e); }
    setDomainSearching(false);
  };

  const handleDomainPurchase = async (domain: string) => {
    if (!jobId) return;
    setLoading(true);
    setPurchaseStatus('PROCESSING');
    try {
      if (IS_OPERATOR) {
        const result = await mailApi.startDomainCheckout(jobId, domain);
        setPurchaseStatus(result.status);
        if (result.status === 'COMPLETED') {
          setDomainInput(domain);
          const parts = domain.split('.');
          const brandName = parts[0] || 'hello';
          setMailboxInput(brandName);
          setOnboarding(prev => ({
            ...prev,
            domain,
            domainMode: 'NEW_DOMAIN',
            dnsPlan: result.dnsPlan,
            mailboxes: [{ email: `${brandName}@${domain}`, displayName: 'Business Email' }],
          }));
          setCurrentStep(2);
        }
      } else {
        const result = await mailApi.requestDomainPurchase(jobId, domain);
        setPurchaseStatus(result.status);
      }
    } catch (e) { devError(e); }
    setLoading(false);
  };

  const handleConnectGoogle = async () => {
    if (!jobId) return;
    setLoading(true);
    try {
      const result = await mailApi.startGoogleOAuth(jobId);
      if (result.authUrl) {
        // Redirect to Google consent screen — callback will return to /inbox/setup
        window.location.href = result.authUrl;
        return;
      }
      // Fallback: if result has email directly (e.g., already connected)
      if (result.email) {
        setOnboarding(prev => ({
          ...prev,
          oauthStatus: { connectedEmail: result.email, scopes: result.scopes },
          mailboxes: [{ email: result.email, displayName: 'Google Workspace' }],
        }));
        setCurrentStep(2);
      }
    } catch (e) { devError(e); }
    setLoading(false);
  };

  const handleRunChecks = async () => {
    if (!jobId) return;
    setChecksRunning(true);
    try {
      const data = await mailApi.runChecks(jobId);
      setOnboarding(prev => ({ ...prev, checks: data.checks }));
    } catch (e) { devError(e); }
    setChecksRunning(false);
  };

  const handleSaveEli = async () => {
    if (!jobId) return;
    const eli = onboarding.eli || {
      canDraft: true,
      canSend: false,
      externalApprovalRequired: true,
      attachmentsAlwaysApproval: true,
      rateLimitPreset: 'CONSERVATIVE' as const,
    };
    try {
      await mailApi.applyEliPolicy(jobId, eli);
    } catch (e) { devError(e); }
  };

  const handleActivate = async () => {
    if (!jobId) return;
    setLoading(true);
    try {
      const data = await mailApi.activate(jobId);
      setActivatedEmail(data.account?.email || '');
      setCompleted(true);
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('mailSetupJobId');
      }
    } catch (e) { devError(e); }
    setLoading(false);
  };

  const updateEli = (key: string, value: any) => {
    setOnboarding(prev => ({
      ...prev,
      eli: {
        canDraft: true,
        canSend: false,
        externalApprovalRequired: true,
        attachmentsAlwaysApproval: true,
        rateLimitPreset: 'CONSERVATIVE' as const,
        ...prev.eli,
        [key]: value,
      },
    }));
  };

  if (completed) {
    return (
      <MailboxSetupShell>
        <View style={s.page}>
          <View style={s.completionContainer}>
            <View style={s.completionIcon}>
              <Ionicons name="checkmark-circle" size={64} color="#22c55e" />
            </View>
            <Text style={s.completionTitle}>Mailbox Active</Text>
            <Text style={s.completionSubtitle}>
              Your mailbox <Text style={s.completionEmail}>{activatedEmail}</Text> is now ready.
            </Text>
            <View style={s.completionBadge}>
              <View style={s.providerDot} />
              <Text style={s.completionBadgeText}>
                {onboarding.provider === 'GOOGLE' ? 'Google Workspace' : 'Aspire Business Email'}
              </Text>
            </View>
            <View style={s.completionActions}>
              <Pressable
                style={({ hovered }: any) => [s.primaryBtn, hovered && s.primaryBtnHover]}
                onPress={() => router.push('/(tabs)/inbox' as any)}
              >
                <Ionicons name="mail" size={18} color="#fff" />
                <Text style={s.primaryBtnText}>Go to Inbox → Mail</Text>
              </Pressable>
              <Pressable
                style={({ hovered }: any) => [s.secondaryBtn, hovered && s.secondaryBtnHover]}
                onPress={() => {
                  setCompleted(false);
                  setCurrentStep(0);
                  setOnboarding({});
                  setJobId(null);
                  setDomainInput('');
                  setMailboxInput('');
                  setDisplayNameInput('');
                  setDomainSearchQuery('');
                  setDomainSearchResults([]);
                  setSelectedDomainResult(null);
                  setPurchaseStatus(null);
                }}
              >
                <Ionicons name="add-circle-outline" size={18} color={Colors.text.secondary} />
                <Text style={s.secondaryBtnText}>Add another mailbox</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </MailboxSetupShell>
    );
  }

  return (
    <MailboxSetupShell>
      <View style={s.page}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
          <View style={s.header}>
            {Platform.OS !== 'web' && <Pressable accessibilityRole="button" accessibilityLabel="Back to Inbox Hub"
              onPress={() => router.push('/(tabs)/inbox')}
              style={({ hovered }: any) => [s.backBtn, hovered && s.backBtnHover]}
            >
              <Ionicons name="arrow-back" size={18} color="#dbe8f1" />
            </Pressable>}
            <Text accessibilityRole="header" style={s.headerTitle}>Mailbox Setup</Text>
          </View>
          <View style={s.stepper}>
            {STEPS.map((step, i) => {
              const isActive = i === currentStep;
              const isDone = i < currentStep;
              return (
                <Pressable
                  key={step}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive, disabled: !isDone }}
                  disabled={!isDone}
                  style={s.stepRow}
                  onPress={() => { if (isDone) setCurrentStep(i); }}
                >
                  <View style={[s.stepCircle, isActive && s.stepCircleActive, isDone && s.stepCircleDone]}>
                    {isDone ? (
                      <Ionicons name="checkmark" size={14} color="#fff" />
                    ) : (
                      <Text style={[s.stepNumber, isActive && s.stepNumberActive]}>{i + 1}</Text>
                    )}
                  </View>
                  {i < STEPS.length - 1 && (
                    <View style={[s.stepLine, isDone && s.stepLineDone]} />
                  )}
                  <Text style={[s.stepLabel, isActive && s.stepLabelActive, isDone && s.stepLabelDone]}>{step}</Text>
                </Pressable>
              );
            })}
          </View>

          {onboarding.lastError && <Text accessibilityRole="alert" style={s.setupError}>{onboarding.lastError}</Text>}
          <View style={s.stepContent}>
            {currentStep === 0 && (
              <Step0ChooseProvider onSelect={handleSelectProvider} loading={loading} />
            )}
            {currentStep === 1 && onboarding.provider === 'POLARIS' && (
              <Step1APolaris
                domainMode={domainMode}
                setDomainMode={setDomainMode}
                domainInput={domainInput}
                setDomainInput={setDomainInput}
                mailboxInput={mailboxInput}
                setMailboxInput={setMailboxInput}
                displayNameInput={displayNameInput}
                setDisplayNameInput={setDisplayNameInput}
                onSave={handleSaveDomain}
                loading={loading}
                onboarding={onboarding}
                dnsChecking={dnsChecking}
                onCheckDns={handleCheckDns}
                domainSearchQuery={domainSearchQuery}
                setDomainSearchQuery={setDomainSearchQuery}
                domainSearchResults={domainSearchResults}
                domainSearching={domainSearching}
                onSearchDomains={handleSearchDomains}
                selectedDomainResult={selectedDomainResult}
                setSelectedDomainResult={setSelectedDomainResult}
                onDomainPurchase={handleDomainPurchase}
                purchaseStatus={purchaseStatus}
                isOperator={IS_OPERATOR}
              />
            )}
            {currentStep === 1 && onboarding.provider === 'GOOGLE' && (
              <Step1BGoogle onConnect={handleConnectGoogle} loading={loading} oauthStatus={onboarding.oauthStatus} />
            )}
            {currentStep === 2 && (
              <Step2Verify
                checks={onboarding.checks || []}
                onRunChecks={handleRunChecks}
                running={checksRunning}
                onContinue={() => setCurrentStep(3)}
              />
            )}
            {currentStep === 3 && (
              <Step3Eli
                eli={onboarding.eli}
                onUpdate={updateEli}
                onSave={handleSaveEli}
                onActivate={handleActivate}
                loading={loading}
              />
            )}
          </View>
        </ScrollView>
      </View>
    </MailboxSetupShell>
  );
}

/* ─── Step 0: Choose Provider ─── */
function Step0ChooseProvider({ onSelect, loading }: { onSelect: (p: MailProvider) => void; loading: boolean }) {
  const [selected, setSelected] = useState<MailProvider | null>(null);
  const { width } = useWindowDimensions();

  return (
    <View style={s.stepPanel}>
      <Text style={s.stepTitle}>Choose Your Email Provider</Text>

      <View style={[s.providerCards, width < 700 && s.providerCardsStacked]}>
        <Pressable
          style={({ hovered }: any) => [s.providerCard, hovered && s.providerCardHover, selected === 'POLARIS' && s.providerCardSelected]}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === 'POLARIS' }}
          onPress={() => setSelected('POLARIS')}
        >
          <View style={[s.providerIconWrap, { backgroundColor: 'rgba(59, 130, 246, 0.12)' }]}>
            <Ionicons name="shield-checkmark" size={28} color="#3B82F6" />
          </View>
          <Text style={s.providerName}>Aspire Business Email</Text>
          <Text style={s.providerDesc}>Set up a mailbox on your business domain.</Text>
          {selected === 'POLARIS' && (
            <View style={s.selectedCheck}>
              <Ionicons name="checkmark-circle" size={22} color="#ecb666" />
            </View>
          )}
        </Pressable>

        <Pressable
          style={({ hovered }: any) => [s.providerCard, hovered && s.providerCardHover, selected === 'GOOGLE' && s.providerCardSelected]}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === 'GOOGLE' }}
          onPress={() => setSelected('GOOGLE')}
        >
          <View style={[s.providerIconWrap, { backgroundColor: 'rgba(234, 67, 53, 0.12)' }]}>
            <Ionicons name="logo-google" size={28} color="#EA4335" />
          </View>
          <Text style={s.providerName}>Google Workspace / Gmail</Text>
          <Text style={s.providerDesc}>Connect an existing Google mailbox.</Text>
          {selected === 'GOOGLE' && (
            <View style={s.selectedCheck}>
              <Ionicons name="checkmark-circle" size={22} color="#ecb666" />
            </View>
          )}
        </Pressable>
      </View>

      <Pressable
        style={({ hovered }: any) => [s.primaryBtn, s.providerContinue, hovered && selected && !loading && s.providerContinueHover, (!selected || loading) && s.primaryBtnDisabled]}
        onPress={() => selected && onSelect(selected)}
        disabled={!selected || loading}
      >
        <Text style={s.providerContinueText}>{loading ? 'Saving...' : 'Continue'}</Text>
        <Ionicons name="arrow-forward" size={16} color="#22180b" />
      </Pressable>
    </View>
  );
}

/* ─── Step 1A: Aspire/Polaris Domain ─── */
function Step1APolaris({
  domainMode, setDomainMode, domainInput, setDomainInput, mailboxInput, setMailboxInput,
  displayNameInput, setDisplayNameInput, onSave, loading, onboarding, dnsChecking, onCheckDns,
  domainSearchQuery, setDomainSearchQuery, domainSearchResults, domainSearching, onSearchDomains,
  selectedDomainResult, setSelectedDomainResult, onDomainPurchase, purchaseStatus, isOperator,
}: any) {
  return (
    <View style={s.stepPanel}>
      <Text style={s.stepTitle}>Configure Domain & Mailbox</Text>
      <Text style={s.stepDescription}>Set up your custom domain and create your first mailbox.</Text>

      {/* Domain mode toggle */}
      <View style={s.segmentedControl}>
        <Pressable
          style={[s.segment, domainMode === 'EXISTING_DOMAIN' && s.segmentActive]}
          onPress={() => setDomainMode('EXISTING_DOMAIN')}
        >
          <Text style={[s.segmentText, domainMode === 'EXISTING_DOMAIN' && s.segmentTextActive]}>Use Existing Domain</Text>
        </Pressable>
        <Pressable
          style={[s.segment, domainMode === 'NEW_DOMAIN' && s.segmentActive]}
          onPress={() => setDomainMode('NEW_DOMAIN')}
        >
          <Text style={[s.segmentText, domainMode === 'NEW_DOMAIN' && s.segmentTextActive]}>Buy New Domain</Text>
        </Pressable>
      </View>

      {domainMode === 'NEW_DOMAIN' && (
        <View style={s.approvalNotice}>
          <Ionicons name="shield-checkmark" size={16} color="#f59e0b" />
          <Text style={s.approvalNoticeText}>
            {isOperator
              ? 'Search and purchase a new domain for your business. Payment will be processed immediately.'
              : 'Domain purchase is a red-tier action requiring approval before execution.'}
          </Text>
        </View>
      )}

      {domainMode === 'NEW_DOMAIN' ? (
        <BuyDomainSection
          searchQuery={domainSearchQuery}
          setSearchQuery={setDomainSearchQuery}
          results={domainSearchResults}
          searching={domainSearching}
          onSearch={onSearchDomains}
          selected={selectedDomainResult}
          setSelected={setSelectedDomainResult}
          onPurchase={onDomainPurchase}
          purchaseStatus={purchaseStatus}
          loading={loading}
          isOperator={isOperator}
        />
      ) : (
        <>
          {/* BYOD Domain input */}
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>Domain</Text>
            <View style={s.inputRow}>
              <TextInput
                style={s.textInput}
                value={domainInput}
                onChangeText={setDomainInput}
                placeholder="yourbusiness.com"
                placeholderTextColor={Colors.text.muted}
              />
            </View>
          </View>

          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>Mailbox Address</Text>
            <View style={s.inputRow}>
              <TextInput
                style={[s.textInput, { flex: 1 }]}
                value={mailboxInput}
                onChangeText={setMailboxInput}
                placeholder="hello"
                placeholderTextColor={Colors.text.muted}
              />
              <Text style={s.inputSuffix}>@{domainInput || 'domain.com'}</Text>
            </View>
          </View>

          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>Display Name</Text>
            <TextInput
              style={s.textInput}
              value={displayNameInput}
              onChangeText={setDisplayNameInput}
              placeholder="Business Email"
              placeholderTextColor={Colors.text.muted}
            />
          </View>

          {/* DNS Preview */}
          {domainInput.trim() && onboarding.dnsPlan && (
            <DnsPreview
              records={onboarding.dnsPlan}
              domain={domainInput}
              dnsStatus={onboarding.dnsStatus}
              onCheckDns={onCheckDns}
              checking={dnsChecking}
            />
          )}

          <Pressable
            style={({ hovered }: any) => [s.primaryBtn, !domainInput.trim() && s.primaryBtnDisabled, hovered && domainInput.trim() && s.primaryBtnHover]}
            onPress={onSave}
            disabled={!domainInput.trim() || loading}
          >
            <Text style={s.primaryBtnText}>{loading ? 'Saving...' : 'Continue to Verification'}</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </Pressable>
        </>
      )}
    </View>
  );
}

/* ─── Buy Domain Section ─── */
function BuyDomainSection({
  searchQuery, setSearchQuery, results, searching, onSearch, selected, setSelected,
  onPurchase, purchaseStatus, loading, isOperator,
}: any) {
  const [showTermPopup, setShowTermPopup] = useState(false);
  const [pendingPurchaseDomain, setPendingPurchaseDomain] = useState<DomainSearchResult | null>(null);

  const handlePurchaseClick = (domain: string) => {
    if (selected?.term && selected.term > 1) {
      setPendingPurchaseDomain(selected);
      setShowTermPopup(true);
    } else {
      onPurchase(domain);
    }
  };

  const confirmMultiYearPurchase = () => {
    if (pendingPurchaseDomain) {
      setShowTermPopup(false);
      onPurchase(pendingPurchaseDomain.domain);
      setPendingPurchaseDomain(null);
    }
  };

  return (
    <View>
      {/* Search bar */}
      <View style={s.fieldGroup}>
        <Text style={s.fieldLabel}>Search for a domain</Text>
        <View style={s.searchRow}>
          <TextInput
            style={[s.textInput, { flex: 1 }]}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="brandname or brandname.com"
            placeholderTextColor={Colors.text.muted}
            onSubmitEditing={onSearch}
          />
          <Pressable
            style={({ hovered }: any) => [s.searchBtn, hovered && s.searchBtnHover]}
            onPress={onSearch}
            disabled={searching || !searchQuery.trim()}
          >
            {searching ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="search" size={16} color="#fff" />
            )}
            <Text style={s.searchBtnText}>{searching ? 'Searching...' : 'Search'}</Text>
          </Pressable>
        </View>
      </View>

      {/* Results */}
      {results.length > 0 && (
        <View style={s.domainResults}>
          <Text style={s.domainResultsTitle}>Available Domains</Text>
          {results.map((r: DomainSearchResult, i: number) => (
            <Pressable
              key={r.domain}
              style={({ hovered }: any) => [
                s.domainResultRow,
                selected?.domain === r.domain && s.domainResultSelected,
                hovered && s.domainResultHover,
                !r.available && s.domainResultUnavailable,
              ]}
              onPress={() => r.available && setSelected(r)}
              disabled={!r.available}
            >
              <View style={s.domainResultLeft}>
                <View style={[s.domainAvailDot, r.available ? s.dotAvailable : s.dotUnavailable]} />
                <Text style={[s.domainResultName, !r.available && { color: Colors.text.muted }]}>{r.domain}</Text>
                {i === 0 && r.available && (
                  <View style={s.exactMatchBadge}>
                    <Text style={s.exactMatchText}>Exact</Text>
                  </View>
                )}
                {r.term && r.term > 1 && r.available && (
                  <View style={s.multiYearBadge}>
                    <Text style={s.multiYearBadgeText}>{r.term}yr min</Text>
                  </View>
                )}
              </View>
              <View style={s.domainResultRight}>
                {r.available ? (
                  <>
                    <Text style={s.domainPrice}>{r.price}</Text>
                    {selected?.domain === r.domain && (
                      <Ionicons name="checkmark-circle" size={18} color="#3B82F6" />
                    )}
                  </>
                ) : (
                  <Text style={s.domainTaken}>Taken</Text>
                )}
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {/* Purchase CTA */}
      {selected && (
        <View style={s.purchaseCTA}>
          <View style={s.purchaseSummary}>
            <Text style={s.purchaseDomain}>{selected.domain}</Text>
            <Text style={s.purchasePrice}>{selected.price}</Text>
          </View>

          {purchaseStatus === 'PENDING_APPROVAL' ? (
            <View style={s.purchasePending}>
              <Ionicons name="time-outline" size={18} color="#f59e0b" />
              <Text style={s.purchasePendingText}>Purchase request submitted. Awaiting approval.</Text>
            </View>
          ) : purchaseStatus === 'PROCESSING' ? (
            <View style={s.purchasePending}>
              <ActivityIndicator size="small" color="#3B82F6" />
              <Text style={[s.purchasePendingText, { color: '#3B82F6' }]}>Processing purchase...</Text>
            </View>
          ) : purchaseStatus === 'COMPLETED' ? (
            <View style={s.purchasePending}>
              <Ionicons name="checkmark-circle" size={18} color="#10B981" />
              <Text style={[s.purchasePendingText, { color: '#10B981' }]}>Domain purchased successfully!</Text>
            </View>
          ) : (
            <Pressable
              style={({ hovered }: any) => [s.primaryBtn, loading && s.primaryBtnDisabled, hovered && !loading && s.primaryBtnHover]}
              onPress={() => handlePurchaseClick(selected.domain)}
              disabled={loading}
            >
              <Ionicons name={isOperator ? 'cart-outline' : 'document-text-outline'} size={16} color="#fff" />
              <Text style={s.primaryBtnText}>
                {isOperator ? 'Purchase Now' : 'Request Purchase'}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Multi-Year Pricing Popup */}
      {showTermPopup && pendingPurchaseDomain && (
        <View style={s.termPopupOverlay}>
          <View style={s.termPopupCard}>
            <View style={s.termPopupHeader}>
              <View style={s.termPopupIconWrap}>
                <Ionicons name="calendar-outline" size={24} color="#3B82F6" />
              </View>
              <Pressable onPress={() => { setShowTermPopup(false); setPendingPurchaseDomain(null); }} style={s.termPopupClose}>
                <Ionicons name="close" size={18} color={Colors.text.muted} />
              </Pressable>
            </View>

            <Text style={s.termPopupTitle}>Multi-Year Registration</Text>
            <Text style={s.termPopupDesc}>
              <Text style={{ fontWeight: '700', color: Colors.text.primary }}>{pendingPurchaseDomain.domain}</Text> requires a minimum{' '}
              <Text style={{ fontWeight: '700', color: '#3B82F6' }}>{pendingPurchaseDomain.term}-year</Text> registration commitment.
            </Text>

            <View style={s.termPopupBreakdown}>
              <View style={s.termPopupRow}>
                <Text style={s.termPopupRowLabel}>Annual price</Text>
                <Text style={s.termPopupRowValue}>{pendingPurchaseDomain.price}</Text>
              </View>
              <View style={s.termPopupDivider} />
              <View style={s.termPopupRow}>
                <Text style={s.termPopupRowLabel}>Registration term</Text>
                <Text style={s.termPopupRowValue}>{pendingPurchaseDomain.term} years</Text>
              </View>
              <View style={s.termPopupDivider} />
              <View style={s.termPopupRow}>
                <Text style={[s.termPopupRowLabel, { fontWeight: '700', color: Colors.text.primary }]}>Total due today</Text>
                <Text style={[s.termPopupRowValue, { fontWeight: '700', color: '#22c55e', fontSize: 16 }]}>
                  {(() => {
                    const priceNum = parseFloat((pendingPurchaseDomain.price || '').replace(/[^0-9.]/g, ''));
                    return `$${(priceNum * (pendingPurchaseDomain.term || 1)).toFixed(2)}`;
                  })()}
                </Text>
              </View>
            </View>

            <View style={s.termPopupActions}>
              <Pressable
                style={({ hovered }: any) => [s.primaryBtn, hovered && s.primaryBtnHover]}
                onPress={confirmMultiYearPurchase}
              >
                <Ionicons name="cart-outline" size={16} color="#fff" />
                <Text style={s.primaryBtnText}>Confirm Purchase</Text>
              </Pressable>
              <Pressable
                style={({ hovered }: any) => [s.secondaryBtn, hovered && s.secondaryBtnHover]}
                onPress={() => { setShowTermPopup(false); setPendingPurchaseDomain(null); }}
              >
                <Text style={s.secondaryBtnText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

/* ─── DNS Preview with Check ─── */
function DnsPreview({ records, domain, dnsStatus, onCheckDns, checking }: {
  records: DnsPlanRecord[];
  domain: string;
  dnsStatus?: { lastCheckedAt: string; results: DnsCheckResult[] };
  onCheckDns: () => void;
  checking: boolean;
}) {
  return (
    <View style={s.dnsSection}>
      <View style={s.dnsHeaderBar}>
        <View>
          <Text style={s.dnsSectionTitle}>DNS Records Required</Text>
          <Text style={s.dnsNote}>Add these records to your DNS provider. Propagation may take up to 48 hours.</Text>
        </View>
        <Pressable
          style={({ hovered }: any) => [s.dnsCheckBtn, hovered && s.dnsCheckBtnHover]}
          onPress={onCheckDns}
          disabled={checking}
        >
          {checking ? (
            <ActivityIndicator size="small" color="#3B82F6" />
          ) : (
            <Ionicons name="refresh" size={14} color="#3B82F6" />
          )}
          <Text style={s.dnsCheckBtnText}>{checking ? 'Checking...' : 'Check DNS'}</Text>
        </Pressable>
      </View>

      {dnsStatus?.lastCheckedAt && (
        <Text style={s.dnsLastChecked}>
          Last checked: {new Date(dnsStatus.lastCheckedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      )}

      <View style={s.dnsTable}>
        <View style={s.dnsHeaderRow}>
          <Text style={[s.dnsHeaderCell, { flex: 0.6 }]}>Type</Text>
          <Text style={[s.dnsHeaderCell, { flex: 1.5 }]}>Host</Text>
          <Text style={[s.dnsHeaderCell, { flex: 2 }]}>Value</Text>
          <Text style={[s.dnsHeaderCell, { flex: 0.6 }]}>Status</Text>
        </View>
        {records.map((rec, i) => {
          const checkResult = dnsStatus?.results?.find(r => r.type === rec.type);
          return (
            <View key={i} style={[s.dnsRow, i % 2 === 0 && s.dnsRowAlt]}>
              <View style={[{ flex: 0.6 }]}>
                <View style={s.dnsTypeBadge}>
                  <Text style={s.dnsTypeBadgeText}>{rec.type}</Text>
                </View>
              </View>
              <Text style={[s.dnsCell, { flex: 1.5 }]} numberOfLines={1}>
                {rec.host === '@' ? domain : `${rec.host}.${domain}`}
              </Text>
              <Text style={[s.dnsCell, { flex: 2 }]} numberOfLines={1}>{rec.value}</Text>
              <View style={[{ flex: 0.6, alignItems: 'center' }]}>
                {checkResult ? (
                  <View style={[s.dnsStatusChip, checkResult.ok ? s.dnsStatusPass : s.dnsStatusFail]}>
                    <Ionicons
                      name={checkResult.ok ? 'checkmark' : 'close'}
                      size={10}
                      color={checkResult.ok ? '#22c55e' : '#ef4444'}
                    />
                    <Text style={[s.dnsStatusText, { color: checkResult.ok ? '#22c55e' : '#ef4444' }]}>
                      {checkResult.ok ? 'PASS' : 'FAIL'}
                    </Text>
                  </View>
                ) : (
                  <Pressable style={{ padding: 4 }}>
                    <Ionicons name="copy-outline" size={14} color={Colors.text.muted} />
                  </Pressable>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {dnsStatus?.results?.some(r => !r.ok) && (
        <View style={s.dnsFailNote}>
          <Ionicons name="information-circle" size={14} color="#f59e0b" />
          <Text style={s.dnsFailNoteText}>
            Some DNS records have not propagated yet. Update your DNS settings and check again.
          </Text>
        </View>
      )}
    </View>
  );
}

/* ─── Step 1B: Google OAuth ─── */
function Step1BGoogle({ onConnect, loading, oauthStatus }: any) {
  if (oauthStatus?.connectedEmail) {
    return (
      <View style={s.stepPanel}>
        <Text style={s.stepTitle}>Google Connected</Text>
        <View style={s.oauthConnected}>
          <View style={s.oauthAvatar}>
            <Ionicons name="logo-google" size={24} color="#EA4335" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.oauthEmail}>{oauthStatus.connectedEmail}</Text>
            <Text style={s.oauthScopes}>
              Scopes: {(oauthStatus.scopes || []).map((sc: string) => sc.replace('gmail.', '')).join(', ')}
            </Text>
          </View>
          <View style={s.connectedBadge}>
            <Ionicons name="checkmark-circle" size={16} color="#22c55e" />
            <Text style={s.connectedBadgeText}>Connected</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={s.stepPanel}>
      <Text style={s.stepTitle}>Connect Google Workspace</Text>
      <Text style={s.stepDescription}>Authorize Aspire to access your Gmail account for reading, drafting, and sending messages.</Text>

      <View style={s.oauthFeatures}>
        <View style={s.oauthFeatureRow}>
          <Ionicons name="lock-closed" size={16} color={Colors.accent.cyan} />
          <Text style={s.oauthFeatureText}>OAuth 2.0 secure authorization</Text>
        </View>
        <View style={s.oauthFeatureRow}>
          <Ionicons name="eye-off" size={16} color={Colors.accent.cyan} />
          <Text style={s.oauthFeatureText}>We never store your password</Text>
        </View>
        <View style={s.oauthFeatureRow}>
          <Ionicons name="shield-checkmark" size={16} color={Colors.accent.cyan} />
          <Text style={s.oauthFeatureText}>Revocable access at any time</Text>
        </View>
      </View>

      <Pressable
        style={({ hovered }: any) => [s.primaryBtn, hovered && s.primaryBtnHover]}
        onPress={onConnect}
        disabled={loading}
      >
        <Ionicons name="logo-google" size={18} color="#fff" />
        <Text style={s.primaryBtnText}>{loading ? 'Connecting...' : 'Connect Google Account'}</Text>
      </Pressable>
    </View>
  );
}

/* ─── Step 2: Verification Checks ─── */
function Step2Verify({ checks, onRunChecks, running, onContinue }: { checks: OnboardingCheck[]; onRunChecks: () => void; running: boolean; onContinue: () => void }) {
  const checkItems = [
    { id: 'LIST', label: 'List messages', icon: 'mail-outline' as const, desc: 'Verify mailbox can receive and list messages' },
    { id: 'DRAFT', label: 'Create draft', icon: 'create-outline' as const, desc: 'Verify draft creation capability' },
    { id: 'SEND_TEST', label: 'Send test email', icon: 'send-outline' as const, desc: 'Send a test message to yourself' },
    { id: 'LABEL', label: 'Apply label / mark read', icon: 'pricetag-outline' as const, desc: 'Verify label and read status management' },
  ];

  const allPassed = checks.length > 0 && checks.every(c => c.status === 'PASS');

  return (
    <View style={s.stepPanel}>
      <Text style={s.stepTitle}>Verification Checks</Text>
      <Text style={s.stepDescription}>Run these checks to confirm your mailbox is working correctly.</Text>

      <View style={s.checksList}>
        {checkItems.map((ci) => {
          const result = checks.find(c => c.id === ci.id);
          const status = result?.status || 'NOT_RUN';
          return (
            <View key={ci.id} style={s.checkRow}>
              <View style={s.checkIconWrap}>
                <Ionicons name={ci.icon} size={18} color={Colors.text.secondary} />
              </View>
              <View style={s.checkInfo}>
                <Text style={s.checkLabel}>{ci.label}</Text>
                <Text style={s.checkDesc}>{ci.desc}</Text>
                {status === 'FAIL' && result?.message && (
                  <Text style={s.checkFail}>{result.message}</Text>
                )}
              </View>
              <View style={[s.checkChip, status === 'PASS' && s.checkChipPass, status === 'FAIL' && s.checkChipFail]}>
                {status === 'PASS' && <Ionicons name="checkmark" size={12} color="#22c55e" />}
                {status === 'FAIL' && <Ionicons name="close" size={12} color="#ef4444" />}
                <Text style={[s.checkChipText, status === 'PASS' && { color: '#22c55e' }, status === 'FAIL' && { color: '#ef4444' }]}>
                  {status === 'NOT_RUN' ? 'Not Run' : status}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <View style={s.checkActions}>
        <Pressable
          style={({ hovered }: any) => [s.primaryBtn, running && s.primaryBtnDisabled, hovered && !running && s.primaryBtnHover]}
          onPress={onRunChecks}
          disabled={running}
        >
          <Ionicons name="play" size={16} color="#fff" />
          <Text style={s.primaryBtnText}>{running ? 'Running Checks...' : 'Run All Checks'}</Text>
        </Pressable>
        {checks.length > 0 && (
          <Pressable
            style={({ hovered }: any) => [s.secondaryBtn, hovered && s.secondaryBtnHover]}
            onPress={onContinue}
          >
            <Text style={s.secondaryBtnText}>{allPassed ? 'Continue' : 'Skip for Now'}</Text>
            <Ionicons name="arrow-forward" size={14} color={Colors.text.secondary} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

/* ─── Step 3: Enable Eli ─── */
function Step3Eli({ eli, onUpdate, onSave, onActivate, loading }: any) {
  const config = eli || {
    canDraft: true,
    canSend: false,
    externalApprovalRequired: true,
    attachmentsAlwaysApproval: true,
    rateLimitPreset: 'CONSERVATIVE',
  };

  return (
    <View style={s.stepPanel}>
      <Text style={s.stepTitle}>Enable Eli (Optional)</Text>
      <Text style={s.stepDescription}>Configure Eli&apos;s email drafting and sending capabilities. You can change these settings later.</Text>

      <View style={s.eliToggleGroup}>
        <View style={s.eliToggle}>
          <View style={s.eliToggleInfo}>
            <Ionicons name="create-outline" size={18} color={Colors.accent.cyan} />
            <View style={{ flex: 1 }}>
              <Text style={s.eliToggleLabel}>Eli can draft emails</Text>
              <Text style={s.eliToggleDesc}>Eli will prepare email drafts for your review</Text>
            </View>
          </View>
          <Switch
            value={config.canDraft}
            onValueChange={(v: boolean) => onUpdate('canDraft', v)}
            trackColor={{ false: '#2C2C2E', true: 'rgba(59, 130, 246, 0.4)' }}
            thumbColor={config.canDraft ? '#3B82F6' : '#636366'}
          />
        </View>

        <View style={s.eliToggle}>
          <View style={s.eliToggleInfo}>
            <Ionicons name="send-outline" size={18} color={Colors.accent.cyan} />
            <View style={{ flex: 1 }}>
              <Text style={s.eliToggleLabel}>Eli can send emails</Text>
              <Text style={s.eliToggleDesc}>Allow Eli to send messages on your behalf</Text>
            </View>
          </View>
          <Switch
            value={config.canSend}
            onValueChange={(v: boolean) => onUpdate('canSend', v)}
            trackColor={{ false: '#2C2C2E', true: 'rgba(59, 130, 246, 0.4)' }}
            thumbColor={config.canSend ? '#3B82F6' : '#636366'}
          />
        </View>
      </View>

      {config.canSend && (
        <View style={s.sendPolicyCard}>
          <View style={s.sendPolicyHeader}>
            <Ionicons name="shield-checkmark" size={16} color="#f59e0b" />
            <Text style={s.sendPolicyTitle}>Send Policy Configuration</Text>
          </View>

          <View style={s.policyToggle}>
            <Text style={s.policyLabel}>External recipients require approval</Text>
            <Switch
              value={config.externalApprovalRequired}
              onValueChange={(v: boolean) => onUpdate('externalApprovalRequired', v)}
              trackColor={{ false: '#2C2C2E', true: 'rgba(245, 158, 11, 0.4)' }}
              thumbColor={config.externalApprovalRequired ? '#f59e0b' : '#636366'}
            />
          </View>

          <View style={s.policyToggle}>
            <Text style={s.policyLabel}>Attachments always require approval</Text>
            <Switch
              value={config.attachmentsAlwaysApproval}
              onValueChange={(v: boolean) => onUpdate('attachmentsAlwaysApproval', v)}
              trackColor={{ false: '#2C2C2E', true: 'rgba(245, 158, 11, 0.4)' }}
              thumbColor={config.attachmentsAlwaysApproval ? '#f59e0b' : '#636366'}
            />
          </View>

          <View style={s.rateLimitSection}>
            <Text style={s.policyLabel}>Rate limit preset</Text>
            <View style={s.segmentedControl}>
              <Pressable
                style={[s.segment, config.rateLimitPreset === 'CONSERVATIVE' && s.segmentActive]}
                onPress={() => onUpdate('rateLimitPreset', 'CONSERVATIVE')}
              >
                <Text style={[s.segmentText, config.rateLimitPreset === 'CONSERVATIVE' && s.segmentTextActive]}>Conservative</Text>
              </Pressable>
              <Pressable
                style={[s.segment, config.rateLimitPreset === 'STANDARD' && s.segmentActive]}
                onPress={() => onUpdate('rateLimitPreset', 'STANDARD')}
              >
                <Text style={[s.segmentText, config.rateLimitPreset === 'STANDARD' && s.segmentTextActive]}>Standard</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <View style={s.checkActions}>
        <Pressable
          style={({ hovered }: any) => [s.primaryBtn, loading && s.primaryBtnDisabled, hovered && !loading && s.primaryBtnHover]}
          onPress={async () => { await onSave(); await onActivate(); }}
          disabled={loading}
        >
          <Ionicons name="checkmark-circle" size={18} color="#fff" />
          <Text style={s.primaryBtnText}>{loading ? 'Activating...' : 'Activate Mailbox'}</Text>
        </Pressable>
        <Pressable
          style={({ hovered }: any) => [s.secondaryBtn, hovered && s.secondaryBtnHover]}
          onPress={onActivate}
          disabled={loading}
        >
          <Text style={s.secondaryBtnText}>Skip Eli, Activate Now</Text>
        </Pressable>
      </View>
    </View>
  );
}

/* ─── Styles ─── */
const s = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#090b0d',
  },
  scrollContent: {
    width: '100%',
    maxWidth: 928,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 64,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 32,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#111315',
    borderWidth: 1,
    borderColor: '#343b40',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { transition: 'all 0.15s ease-out', cursor: 'pointer' } : {}),
  } as any,
  backBtnHover: {
    backgroundColor: Colors.background.tertiary,
    borderColor: Colors.border.default,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '600',
    color: '#f0f3f4',
    letterSpacing: -0.3,
  },


  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 36,
    paddingHorizontal: 4,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}),
  } as any,
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#111315',
    borderWidth: 1.5,
    borderColor: Colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  stepCircleActive: {
    borderColor: '#ecb666',
    backgroundColor: '#31271b',
  },
  stepCircleDone: {
    borderColor: '#79b994',
    backgroundColor: '#79b994',
  },
  stepNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: '#aab8c4',
  },
  stepNumberActive: {
    color: '#ecb666',
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#343b40',
    marginHorizontal: -2,
  },
  stepLineDone: {
    backgroundColor: '#79b994',
  },
  stepLabel: {
    position: 'absolute',
    top: 34,
    left: 0,
    fontSize: 11,
    color: '#aab8c4',
    fontWeight: '500',
    width: '100%',
    minWidth: 54,
  } as any,
  stepLabelActive: {
    color: '#ecb666',
    fontWeight: '600',
  },
  stepLabelDone: {
    color: '#79b994',
  },

  stepContent: {
    marginTop: 16,
  },
  stepPanel: {
    backgroundColor: '#111315',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#343b40',
    ...(Platform.OS === 'web' ? { backgroundImage: 'linear-gradient(145deg, #15181a, #101214 85%)', boxShadow: '0 16px 38px #0003' } : {}),
  } as any,
  stepTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f0f3f4',
    letterSpacing: -0.2,
    marginBottom: 16,
  },
  stepDescription: {
    fontSize: 14,
    color: '#c7d3dd',
    lineHeight: 22,
    marginBottom: 24,
  },

  providerCards: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  providerCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 140,
    backgroundColor: '#0d1012',
    borderRadius: 12,
    padding: 22,
    borderWidth: 1.5,
    borderColor: '#343b40',
    position: 'relative',
    ...(Platform.OS === 'web' ? { transition: 'all 0.2s ease-out', cursor: 'pointer' } : {}),
  } as any,
  providerCardSelected: {
    borderColor: '#ecb666',
    backgroundColor: '#211b14',
  },
  providerCardHover: {
    borderColor: Colors.border.default,
    ...(Platform.OS === 'web' ? { transform: 'translateY(-2px)', boxShadow: '0 4px 20px rgba(0,0,0,0.2)' } : {}),
  } as any,
  providerIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  providerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f0f3f4',
    marginBottom: 6,
  },
  providerDesc: {
    fontSize: 13,
    color: '#c7d3dd',
    lineHeight: 20,
  },
  selectedCheck: {
    position: 'absolute',
    top: 14,
    right: 14,
  },

  providerCardsStacked: { flexDirection: 'column' },
  providerContinue: { alignSelf: 'flex-end', backgroundColor: '#ecb666', borderRadius: 9, ...(Platform.OS === 'web' ? { boxShadow: '0 4px 16px #0004' } : {}) },
  providerContinueHover: { backgroundColor: '#ffce85' },
  providerContinueText: { color: '#22180b', fontSize: 14, fontWeight: '700' },
  setupError: { color: '#ffbc9e', fontSize: 14, marginBottom: 8 },

  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: Colors.background.tertiary,
    borderRadius: 10,
    padding: 3,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: '#3B82F6',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text.muted,
  },
  segmentTextActive: {
    color: '#fff',
  },

  approvalNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.15)',
    marginBottom: 20,
  },
  approvalNoticeText: {
    fontSize: 13,
    color: '#f59e0b',
    flex: 1,
    lineHeight: 20,
  },

  fieldGroup: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    backgroundColor: Colors.background.tertiary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.text.primary,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
    flex: 1,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none', transition: 'border-color 0.15s ease-out' } : {}),
  } as any,
  inputSuffix: {
    fontSize: 14,
    color: Colors.text.muted,
    marginLeft: 8,
    fontWeight: '500',
  },

  searchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    ...(Platform.OS === 'web' ? { cursor: 'pointer', transition: 'all 0.15s ease-out' } : {}),
  } as any,
  searchBtnHover: {
    backgroundColor: '#1d4ed8',
  },
  searchBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },

  domainResults: {
    marginBottom: 20,
  },
  domainResultsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  domainResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: Colors.background.tertiary,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border.subtle,
    marginBottom: 6,
    ...(Platform.OS === 'web' ? { cursor: 'pointer', transition: 'all 0.15s ease-out' } : {}),
  } as any,
  domainResultSelected: {
    borderColor: '#3B82F6',
    backgroundColor: 'rgba(59, 130, 246, 0.06)',
  },
  domainResultHover: {
    borderColor: Colors.border.default,
  },
  domainResultUnavailable: {
    opacity: 0.5,
    ...(Platform.OS === 'web' ? { cursor: 'not-allowed' } : {}),
  } as any,
  domainResultLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  domainAvailDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotAvailable: {
    backgroundColor: '#22c55e',
  },
  dotUnavailable: {
    backgroundColor: '#ef4444',
  },
  domainResultName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  exactMatchBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
  },
  exactMatchText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3B82F6',
  },
  domainResultRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  domainPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#22c55e',
  },
  domainTaken: {
    fontSize: 12,
    color: Colors.text.muted,
    fontStyle: 'italic',
  },

  purchaseCTA: {
    backgroundColor: Colors.background.tertiary,
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
    marginBottom: 20,
  },
  purchaseSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  purchaseDomain: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  purchasePrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#22c55e',
  },
  purchasePending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.06)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.12)',
  },
  purchasePendingText: {
    fontSize: 13,
    color: '#f59e0b',
    flex: 1,
  },

  dnsSection: {
    marginTop: 8,
    marginBottom: 24,
  },
  dnsHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  dnsSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: 4,
  },
  dnsNote: {
    fontSize: 12,
    color: Colors.text.muted,
    lineHeight: 18,
  },
  dnsCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.15)',
    ...(Platform.OS === 'web' ? { cursor: 'pointer', transition: 'all 0.15s ease-out' } : {}),
  } as any,
  dnsCheckBtnHover: {
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
  },
  dnsCheckBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
  },
  dnsLastChecked: {
    fontSize: 11,
    color: Colors.text.muted,
    marginBottom: 8,
  },
  dnsTable: {
    backgroundColor: Colors.background.tertiary,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
    overflow: 'hidden',
  },
  dnsHeaderRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.subtle,
  },
  dnsHeaderCell: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.text.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  dnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  dnsRowAlt: {
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  dnsTypeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
  },
  dnsTypeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3B82F6',
    letterSpacing: 0.5,
  },
  dnsCell: {
    fontSize: 12,
    color: Colors.text.secondary,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  dnsStatusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dnsStatusPass: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
  },
  dnsStatusFail: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  dnsStatusText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  dnsFailNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    padding: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.06)',
    borderRadius: 8,
  },
  dnsFailNoteText: {
    fontSize: 12,
    color: '#f59e0b',
    flex: 1,
    lineHeight: 18,
  },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    ...(Platform.OS === 'web' ? { transition: 'all 0.15s ease-out', cursor: 'pointer', boxShadow: '0 4px 16px rgba(37, 99, 235, 0.25)' } : {}),
  } as any,
  primaryBtnHover: {
    backgroundColor: '#1d4ed8',
    ...(Platform.OS === 'web' ? { transform: 'translateY(-1px)', boxShadow: '0 6px 20px rgba(37, 99, 235, 0.35)' } : {}),
  } as any,
  primaryBtnDisabled: {
    opacity: 0.4,
    ...(Platform.OS === 'web' ? { cursor: 'not-allowed' } : {}),
  } as any,
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    ...(Platform.OS === 'web' ? { transition: 'all 0.15s ease-out', cursor: 'pointer' } : {}),
  } as any,
  secondaryBtnHover: {
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  secondaryBtnText: {
    fontSize: 14,
    color: Colors.text.muted,
    fontWeight: '500',
  },

  oauthFeatures: {
    backgroundColor: Colors.background.tertiary,
    borderRadius: 12,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
    gap: 14,
  },
  oauthFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  oauthFeatureText: {
    fontSize: 13,
    color: Colors.text.secondary,
  },
  oauthConnected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    backgroundColor: Colors.background.tertiary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    marginTop: 16,
  },
  oauthAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(234, 67, 53, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  oauthEmail: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  oauthScopes: {
    fontSize: 12,
    color: Colors.text.muted,
    marginTop: 3,
  },
  connectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
  },
  connectedBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#22c55e',
  },

  checksList: {
    gap: 4,
    marginBottom: 24,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: Colors.background.tertiary,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
  },
  checkIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInfo: {
    flex: 1,
  },
  checkLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  checkDesc: {
    fontSize: 12,
    color: Colors.text.muted,
    marginTop: 2,
  },
  checkFail: {
    fontSize: 12,
    color: '#ef4444',
    marginTop: 4,
  },
  checkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  checkChipPass: {
    backgroundColor: 'rgba(34, 197, 94, 0.08)',
    borderColor: 'rgba(34, 197, 94, 0.15)',
  },
  checkChipFail: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.15)',
  },
  checkChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.text.muted,
  },
  checkActions: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },

  eliToggleGroup: {
    gap: 4,
    marginBottom: 20,
  },
  eliToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: Colors.background.tertiary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
  },
  eliToggleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 16,
  },
  eliToggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  eliToggleDesc: {
    fontSize: 12,
    color: Colors.text.muted,
    marginTop: 2,
  },

  sendPolicyCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.04)',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.12)',
    marginBottom: 24,
  },
  sendPolicyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sendPolicyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f59e0b',
  },
  policyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(245, 158, 11, 0.08)',
  },
  policyLabel: {
    fontSize: 13,
    color: Colors.text.secondary,
    flex: 1,
  },
  rateLimitSection: {
    marginTop: 12,
    gap: 8,
  },

  providerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22c55e',
  },

  receiptRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
  },
  receiptDotSuccess: {
    backgroundColor: '#22c55e',
  },
  receiptDotFail: {
    backgroundColor: '#ef4444',
  },
  receiptDotPending: {
    backgroundColor: '#f59e0b',
  },
  receiptAction: {
    fontSize: 12,
    color: Colors.text.secondary,
    fontWeight: '500',
  },

  completionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 48,
  },
  completionIcon: {
    marginBottom: 20,
  },
  completionTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.text.primary,
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  completionSubtitle: {
    fontSize: 15,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 16,
  },
  completionEmail: {
    color: Colors.accent.cyan,
    fontWeight: '600',
  },
  completionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(34, 197, 94, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.15)',
    marginBottom: 32,
  },
  completionBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#22c55e',
  },
  completionActions: {
    gap: 12,
    alignItems: 'center',
  },

  multiYearBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
  },
  multiYearBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#f59e0b',
  },

  termPopupOverlay: {
    ...(Platform.OS === 'web' ? { position: 'fixed' as any } : { position: 'absolute' as any }),
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    paddingHorizontal: 24,
  } as any,
  termPopupCard: {
    width: '100%' as any,
    maxWidth: 440,
    backgroundColor: Colors.surface.card,
    borderRadius: 20,
    padding: 28,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
    ...(Platform.OS === 'web' ? { boxShadow: '0 24px 48px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.04)' } : {}),
  } as any,
  termPopupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  termPopupIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  termPopupClose: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}),
  } as any,
  termPopupTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text.primary,
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  termPopupDesc: {
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 22,
    marginBottom: 24,
  },
  termPopupBreakdown: {
    backgroundColor: Colors.background.tertiary,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
  },
  termPopupRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  termPopupRowLabel: {
    fontSize: 14,
    color: Colors.text.secondary,
  },
  termPopupRowValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  termPopupDivider: {
    height: 1,
    backgroundColor: Colors.border.subtle,
  },
  termPopupActions: {
    gap: 10,
  },
});


export default function MailboxSetupScreen() {
  return (
    <PageErrorBoundary pageName="inbox-setup">
      <MailboxSetupContent />
    </PageErrorBoundary>
  );
}
