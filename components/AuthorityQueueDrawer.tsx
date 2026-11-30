/**
 * AuthorityQueueDrawer — Premium right-edge slide-out for the Authority Queue.
 *
 * Hidden by default. A vertical "Authority" tab sticks out on the right edge of
 * the viewport (Aspire grey). Clicking it opens a slide-out panel containing
 * the existing Authority Queue cards. Closing returns it to the tab-only state.
 *
 * Web-first (position:fixed). On native it falls back to absolute positioning
 * inside its parent.
 */
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, ScrollView, Modal, Image, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Spacing, BorderRadius } from '@/constants/tokens';
import { AuthorityQueueCard } from '@/components/AuthorityQueueCard';
import { useDynamicAuthorityQueue, removeAuthorityItem } from '@/lib/authorityQueueStore';
import { useSupabase, useTenant } from '@/providers';
import { useBackendConnected, useDeviceOnline } from '@/lib/connectivityStore';
import { stripLegalSuffixes } from '@/lib/businessName';
import { DocumentPreviewModal } from '@/components/DocumentPreviewModal';
import { DESK_PREVIEW_ASPECT_RATIO, depthLayoutPreview, HomeLayoutStage, layoutSelection } from '@/components/desktop/HomeLayoutStage';
import { AspireGlassLayer } from '@/components/desktop/AspireDepthGlass';

const PANEL_WIDTH = 460;
const TAB_WIDTH = 36;
const TAB_HEIGHT = 140;
const TAB_Y_OFFSET = -60;
const TAB_GAP = 8;
const workspaceLayouts = [
  { id: 'desk', title: 'Aspire Desk', preview: require('../assets/images/aspire-desk-preview.webp') },
  { id: 'depth', title: 'Aspire Depth', preview: depthLayoutPreview },
] as const;
const workspaceSections = [
  { id: 'authority', label: 'Authority Queue' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'company', label: 'Company & Suite' },
  { id: 'layout', label: 'Layout' },
] as const;
type WorkspaceSection = typeof workspaceSections[number]['id'];

function WorkspaceCompanySection() {
  const { tenant, isLoading } = useTenant();
  const connected = useBackendConnected();
  const online = useDeviceOnline();
  if (isLoading && !tenant) return <Text style={s.workspaceMeta}>Loading company details…</Text>;
  if (!tenant) return <Text style={s.workspaceMeta}>Company details are unavailable.</Text>;

  const name = stripLegalSuffixes(tenant.businessName) || tenant.businessName;
  const status = !online ? 'Offline' : connected ? 'Connected' : 'Server unavailable';
  return (
    <>
      <View style={s.workspaceCard}>
        <Ionicons name="business-outline" size={23} color={Colors.orb.idle.light} />
        <View style={s.workspaceCardBody}>
          <Text style={s.workspaceCardTitle}>{name}</Text>
          <Text style={s.workspaceMeta}>{status}</Text>
        </View>
      </View>
      <Text style={s.workspaceSectionTitle}>Company suites</Text>
      <View style={s.workspaceCard} testID="workspace-current-suite">
        <View style={s.workspaceCardBody}>
          <Text style={s.workspaceCardTitle}>{name}</Text>
          <Text style={s.workspaceMeta}>
            Suite {tenant.displayId || 'pending'} · Office {tenant.officeDisplayId || 'pending'}
          </Text>
        </View>
        <Text style={s.workspaceCurrent}>Current</Text>
      </View>
      <Text style={s.workspaceMeta}>Only one suite is available in this session.</Text>
    </>
  );
}

function labelForType(t: string): string {
  switch (t) {
    case 'invoice': return 'invoice';
    case 'quote': return 'quote';
    case 'contract': return 'contract';
    default: return 'request';
  }
}

interface AuthorityQueueDrawerProps {
  title?: string;
  accentColor?: string;
  showHomeLayout?: boolean;
  depth?: boolean;
  notifications?: { unreadCount: number; renderPanel: (onSelect: () => void) => React.ReactNode };
}

export function AuthorityQueueDrawer({
  title = 'Authority Queue',
  accentColor,
  showHomeLayout = false,
  depth = false,
  notifications,
}: AuthorityQueueDrawerProps) {
  const router = useRouter();
  const { session } = useSupabase();
  const items = useDynamicAuthorityQueue();
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<WorkspaceSection>('authority');
  const [layoutOpen, setLayoutOpen] = useState(false);
  const { width: windowWidth } = useWindowDimensions();
  const [reviewPreview, setReviewPreview] = useState<{
    visible: boolean;
    type: 'invoice' | 'quote' | 'contract' | 'report' | 'email' | 'document' | 'recording';
    documentName?: string;
    pandadocDocumentId?: string;
    draftSummary?: string;
    amount?: number;
    customerName?: string;
    currency?: string;
    livePreviewUrl?: string;
  }>({ visible: false, type: 'document' });

  const toggle = useCallback(() => setOpen(o => !o), []);
  const close = useCallback(() => setOpen(false), []);
  const closeLayout = useCallback(() => setLayoutOpen(false), []);
  const openDepth = () => {
    closeLayout();
    router.push('/aspire-depth');
  };
  const openDesk = () => {
    close();
    router.dismissTo('/(tabs)');
  };
  useEffect(() => {
    if (!depth || !open || reviewPreview.visible || Platform.OS !== 'web') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [close, depth, open, reviewPreview.visible]);

  // Per-item in-flight set so the user can't double-fire approve/deny while
  // the orchestrator is resuming. Also drives the inline toast feedback row
  // so the user actually sees whether approve/deny landed.
  const [inFlight, setInFlight] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<null | { kind: 'success' | 'error'; message: string }>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const flashToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), kind === 'success' ? 2400 : 4000);
  }, []);

  const callDecision = useCallback(async (
    endpoint: 'approve' | 'deny',
    item: any,
  ): Promise<{ ok: boolean; status: number; body?: any; message?: string }> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;
    try {
      const res = await fetch(`/api/authority-queue/${item.id}/${endpoint}`, {
        method: 'POST',
        headers,
        body: endpoint === 'deny' ? JSON.stringify({ reason: 'user_denied' }) : JSON.stringify({}),
      });
      const text = await res.text();
      let body: any = null;
      try { body = text ? JSON.parse(text) : null; } catch { body = text; }
      if (!res.ok) {
        const message = (body && (body.message || body.error)) || `HTTP ${res.status}`;
        return { ok: false, status: res.status, body, message };
      }
      return { ok: true, status: res.status, body };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        message: err instanceof Error ? err.message : 'Network error',
      };
    }
  }, [session?.access_token]);

  const handleAction = useCallback(async (item: any, action: string) => {
    if (action === 'join') {
      router.push('/session/conference-live' as any);
      return;
    }

    if (action === 'approve' || action === 'deny') {
      if (inFlight.has(item.id)) return;
      setInFlight(prev => { const next = new Set(prev); next.add(item.id); return next; });

      const result = await callDecision(action, item);

      setInFlight(prev => { const next = new Set(prev); next.delete(item.id); return next; });

      if (result.ok) {
        if (action === 'approve') {
          // Backend already called orchestrator /v1/resume which dispatches
          // the real invoice.send (or whatever the queued tool is). Surface
          // whether the downstream execution actually ran so the user knows
          // the invoice was sent and not just marked approved.
          const sent = result.body?.executed === true;
          flashToast(
            sent ? 'success' : 'error',
            sent
              ? `Approved — ${labelForType(item.type)} sent`
              : `Approved, but send failed${result.body?.error ? `: ${result.body.error}` : ''}. Will retry.`
          );
        } else {
          flashToast('success', `Denied — ${labelForType(item.type)} voided`);
        }
        removeAuthorityItem(item.id);
      } else {
        flashToast('error', `${action === 'approve' ? 'Approve' : 'Deny'} failed: ${result.message}`);
      }
      return;
    }

    if (action === 'review') {
      const docType: any = item.type === 'invoice' ? 'invoice'
        : item.type === 'quote' ? 'quote'
        : item.type === 'contract' ? 'contract'
        : 'document';
      const meta = item.documentPreview?.metadata;
      // Render the live invoice/quote document inline (Stripe hosted URL) inside
      // the preview modal instead of bouncing the user out to a new browser tab.
      // The modal exposes an "Open in new tab" action when external access is
      // needed (e.g. paying the invoice on Stripe).
      setReviewPreview({
        visible: true,
        type: docType,
        documentName: item.title,
        pandadocDocumentId: item.pandadocDocumentId,
        draftSummary: item.draftSummary,
        amount: meta?.amount ? parseFloat(String(meta.amount).replace(/[^0-9.-]/g, '')) : undefined,
        customerName: meta?.counterparty,
        currency: 'USD',
        // Pick the iframe-able URL in priority order:
        //   1) invoicePdfUrl (proxy URL the mapper already built)
        //   2) stripeInvoiceId → construct the proxy URL inline (covers
        //      stale FE bundles where the mapper derivation didn't apply)
        //   3) hostedInvoiceUrl (Stripe-hosted page — only iframe-friendly
        //      AFTER our proxy rewrites it; raw Stripe URLs DENY iframes)
        // Stripe sets X-Frame-Options: DENY on invoice.stripe.com AND
        // pay.stripe.com, so we MUST iframe our same-origin proxy at
        // /api/stripe/invoices/{id}/pdf — never the Stripe URL directly.
        livePreviewUrl:
          item.invoicePdfUrl
          || (item.stripeInvoiceId
            ? `/api/stripe/invoices/${encodeURIComponent(item.stripeInvoiceId)}/pdf`
            : undefined)
          || item.hostedInvoiceUrl,
      });
    }
  }, [router, session?.access_token, inFlight, callDecision, flashToast]);

  const count = items.length;
  const showAuthority = !depth || section === 'authority';
  const unreadCount = notifications?.unreadCount ?? 0;
  const workspaceHint = [
    count > 0 && `${count} pending approval${count === 1 ? '' : 's'}`,
    unreadCount > 0 && `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`,
  ].filter(Boolean).join(', ');

  return (
    <>
      {/* Backdrop — clicking it closes the panel */}
      {open && (
        <Pressable
          style={s.backdrop}
          onPress={close}
          testID="authority-drawer-backdrop"
        />
      )}

      {/* Slide-out panel */}
      <View
        style={[
          s.panel,
          depth && { width: Math.min(PANEL_WIDTH, windowWidth) },
          { transform: [{ translateX: open ? 0 : PANEL_WIDTH + 40 }] },
        ]}
        pointerEvents={open ? 'auto' : 'none'}
        aria-hidden={depth && !open ? true : undefined}
        testID={depth ? 'workspace-drawer' : 'authority-drawer-panel'}
      >
        <View style={s.panelHeader}>
          <View style={s.panelHeaderLeft}>
            <Ionicons name={depth ? 'grid-outline' : 'shield-checkmark'} size={18} color={accentColor ?? "#3B82F6"} />
            <Text style={[s.panelTitle, depth && s.workspaceTitle]}>{depth ? 'Workspace' : title}</Text>
            {count > 0 && (
              <View style={s.panelCountBadge}>
                <Text style={s.panelCountText}>{count}</Text>
              </View>
            )}
          </View>
          <Pressable onPress={close} style={s.panelClose} testID="authority-drawer-close" accessibilityRole="button" accessibilityLabel={depth ? 'Close Workspace' : 'Close Authority Queue'}>
            <Ionicons name="close" size={18} color={Colors.text.secondary} />
          </Pressable>
        </View>

        {depth && <View style={s.workspaceTabs} accessibilityRole="tablist" accessibilityLabel="Workspace sections">
          {workspaceSections.filter(({ id }) => id !== 'notifications' || notifications).map(({ id, label }) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityHint={id === 'notifications' && unreadCount > 0 ? `${unreadCount} unread` : undefined}
              aria-selected={section === id}
              onPress={() => setSection(id)}
              style={[s.workspaceTab, section === id && s.workspaceTabActive]}
            >
              <Text style={[s.workspaceTabText, section === id && s.workspaceTabTextActive]}>{label}</Text>
              {id === 'notifications' && unreadCount > 0 && <View style={s.workspaceNotificationDot} />}
            </Pressable>
          ))}
        </View>}

        {showAuthority ? <>
        {/* Inline action feedback — surfaces approve/deny results so the user
            actually sees whether the invoice got sent off, vs the prior
            silent-swallow behavior. */}
        {toast && (
          <View
            style={[
              s.toast,
              toast.kind === 'success' ? s.toastSuccess : s.toastError,
            ]}
            testID="authority-drawer-toast"
          >
            <Ionicons
              name={toast.kind === 'success' ? 'checkmark-circle' : 'alert-circle'}
              size={14}
              color={toast.kind === 'success' ? '#34c759' : '#ff3b30'}
            />
            <Text style={s.toastText} numberOfLines={2}>{toast.message}</Text>
          </View>
        )}

        <ScrollView
          style={s.panelBody}
          contentContainerStyle={s.panelBodyContent}
          showsVerticalScrollIndicator={false}
        >
          {count > 0 ? (
            items.map((item) => {
              const busy = inFlight.has(item.id);
              return (
                <View
                  key={item.id}
                  style={[s.cardWrap, busy && s.cardWrapBusy]}
                  pointerEvents={busy ? 'none' : 'auto'}
                >
                  <AuthorityQueueCard
                    item={item}
                    onAction={(action) => handleAction(item, action)}
                  />
                  {busy && (
                    <View style={s.cardBusyOverlay} pointerEvents="none">
                      <Text style={s.cardBusyText}>Sending…</Text>
                    </View>
                  )}
                </View>
              );
            })
          ) : (
            <View style={s.empty}>
              <Ionicons name="shield-checkmark-outline" size={28} color={accentColor ?? Colors.accent.cyan} />
              <Text style={s.emptyHeadline}>Your approval queue is clear</Text>
              <Text style={s.emptyBody}>
                When agents need your sign-off — invoices over $500, contracts, payments — they land here. Every action leaves a receipt.
              </Text>
            </View>
          )}
        </ScrollView>

        <Pressable
          onPress={() => { close(); router.push('/inbox' as any); }}
          style={s.panelFooter}
          testID="authority-drawer-view-all"
        >
          <Text style={s.panelFooterText}>View all</Text>
          <Ionicons name="arrow-forward" size={14} color="rgba(255,255,255,0.7)" />
        </Pressable>
        </> : section === 'notifications' ? notifications?.renderPanel(close) : (
          <ScrollView
            key={section}
            style={s.panelBody}
            contentContainerStyle={[s.workspaceBody, section === 'layout' && s.workspaceLayoutBody]}
            showsVerticalScrollIndicator={false}
          >
            {section === 'company' ? <WorkspaceCompanySection /> : workspaceLayouts.map(({ id, title, preview }) => {
              const current = id === (depth ? 'depth' : 'desk');
              return (
                <Pressable
                  key={id}
                  style={[s.workspaceLayout, current && s.workspaceLayoutCurrent]}
                  onPress={id === 'desk' ? openDesk : openDepth}
                  disabled={current}
                  testID={current ? 'workspace-current-layout' : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={current ? `${title}, current layout` : `Switch to ${title}`}
                  accessibilityState={{ selected: current, disabled: current }}
                  {...(Platform.OS === 'web' && current ? { 'aria-current': true } : {})}
                >
                  <View style={s.workspaceLayoutPreview}>
                    <Image source={preview} style={s.layoutPreviewImage} resizeMode="contain" accessible={false} />
                  </View>
                  <View style={s.workspaceLayoutCaption}>
                    <Text style={s.workspaceLayoutTitle}>{title}</Text>
                    {current ? (
                      <View style={s.workspaceLayoutBadge}>
                        <Ionicons name="checkmark" size={13} color={Colors.orb.idle.light} />
                        <Text style={s.workspaceCurrent}>Current</Text>
                      </View>
                    ) : <Ionicons name="chevron-forward" size={17} color={Colors.text.secondary} />}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {showHomeLayout && !depth && <>
        <Pressable
          onPress={() => setLayoutOpen(true)}
          style={[s.tab, s.layoutTab, open && s.tabHidden]}
          testID="home-layout-tab"
          accessibilityRole="button"
          accessibilityLabel="Open home layout"
          accessibilityState={{ expanded: layoutOpen }}
        >
          <View style={s.tabInner}>
            <Ionicons name="layers" size={14} color={Colors.text.primary} />
            <Text style={s.tabLabel}>LAYOUT</Text>
          </View>
        </Pressable>
        <Modal visible={layoutOpen} transparent animationType="fade" onRequestClose={closeLayout}>
          <View style={s.layoutOverlay}>
            <Pressable style={s.layoutBackdrop} onPress={closeLayout} accessible={false} tabIndex={-1} testID="home-layout-backdrop" />
            {Platform.OS === 'web' ? <HomeLayoutStage onClose={closeLayout} onOpenDepth={openDepth} /> : <View style={s.layoutPanel} testID="home-layout-panel" accessibilityLabel="Home layout">
              <View style={s.layoutHeader}>
                <Text style={s.layoutTitle} accessibilityRole="header">Home layout</Text>
                <Pressable style={s.panelClose} onPress={closeLayout} accessibilityRole="button" accessibilityLabel="Close home layout">
                  <Ionicons name="close" size={18} color={Colors.text.secondary} />
                </Pressable>
              </View>
              <ScrollView style={s.layoutScroll} showsVerticalScrollIndicator={false}>
                <View style={[s.layoutOptions, windowWidth < 540 && s.layoutOptionsStacked]}>
                  <View style={s.layoutOption}>
                    <View style={[s.layoutPreview, s.layoutPreviewCurrent]} testID="home-layout-desk-preview">
                      <Image
                        source={require('../assets/images/aspire-desk-preview.webp')}
                        style={s.layoutPreviewImage}
                        resizeMode="contain"
                        accessibilityLabel="Aspire Desk homepage preview"
                      />
                    </View>
                    <View style={s.layoutCaption}>
                      <Text style={s.layoutName}>Aspire Desk</Text>
                      <Text style={s.layoutDetail}>Current</Text>
                    </View>
                  </View>
                  <Pressable style={s.layoutOption} accessibilityRole="button" accessibilityLabel="Open Aspire Depth" onPress={openDepth}>
                    <View style={s.layoutPreview} testID="home-layout-depth-preview">
                      <Image source={depthLayoutPreview} style={s.layoutPreviewImage} resizeMode="contain" accessible={false} />
                    </View>
                    <Text style={s.layoutName}>Aspire Depth</Text>
                  </Pressable>
                </View>
              </ScrollView>
            </View>}
          </View>
        </Modal>
      </>}

      {/* Right-edge tab — visible only when panel closed */}
      <Pressable
        onPress={toggle}
        style={[s.tab, depth && s.depthTab, open && s.tabHidden]}
        testID={depth ? 'workspace-tab' : 'authority-drawer-tab'}
        accessibilityRole="button"
        accessibilityLabel={depth ? 'Open Workspace' : `Open ${title}`}
        accessibilityHint={depth && workspaceHint ? workspaceHint : undefined}
        aria-expanded={open}
      >
        {depth && <View pointerEvents="none" style={s.depthTabGlass}><AspireGlassLayer radius={8} /></View>}
        <View style={[s.tabInner, depth && s.workspaceTabContent]}>
          <View>
            <Ionicons name={depth ? 'grid-outline' : 'shield-checkmark'} size={14} color={accentColor ?? "#ffffff"} />
            {depth && unreadCount > 0 && <View style={s.workspaceUnreadDot} testID="workspace-unread-notifications" />}
          </View>
          <Text style={[s.tabLabel, depth && s.workspaceTabLabel, depth && Platform.OS !== 'web' && s.workspaceNativeTabLabel]}>{depth ? 'WORKSPACE' : 'AUTHORITY'}</Text>
          {count > 0 && (
            <View style={s.tabBadge}>
              <Text style={s.tabBadgeText}>{count}</Text>
            </View>
          )}
        </View>
      </Pressable>

      <DocumentPreviewModal
        visible={reviewPreview.visible}
        onClose={() => setReviewPreview(p => ({ ...p, visible: false }))}
        type={reviewPreview.type}
        documentName={reviewPreview.documentName}
        pandadocDocumentId={reviewPreview.pandadocDocumentId}
        draftSummary={reviewPreview.draftSummary}
        amount={reviewPreview.amount}
        customerName={reviewPreview.customerName}
        currency={reviewPreview.currency}
        livePreviewUrl={reviewPreview.livePreviewUrl}
      />
    </>
  );
}

const fixedPos: any = Platform.OS === 'web' ? { position: 'fixed' } : { position: 'absolute' };

const s = StyleSheet.create({
  backdrop: {
    ...fixedPos,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    // Founder lock 2026-05-13: heavier tint + blur so the homepage
    // recedes and full attention lands on the Authority Queue drawer.
    // 0.62 alpha + 6px blur is the same "modal-modal" treatment used on
    // DocumentPreviewModal — feels like a focused overlay, not just a
    // tinted scrim.
    backgroundColor: 'rgba(0,0,0,0.62)',
    zIndex: 90,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(6px)',
      WebkitBackdropFilter: 'blur(6px)',
      transition: 'opacity 180ms ease-out',
    } : {}),
  } as any,

  // ── Right-edge tab ────────────────────────────────────────────────
  tab: {
    ...fixedPos,
    top: '50%',
    right: 0,
    transform: [{ translateY: TAB_Y_OFFSET }],
    width: TAB_WIDTH,
    height: TAB_HEIGHT,
    backgroundColor: '#2C2C2E', // Aspire grey
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderWidth: 1,
    borderRightWidth: 0,
    borderColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 80,
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  } as any,
  layoutTab: {
    transform: [{ translateY: TAB_Y_OFFSET - TAB_HEIGHT - TAB_GAP }],
    backgroundColor: Colors.accent.blue,
  },
  depthTab: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    overflow: 'hidden',
    shadowOpacity: 0,
  },
  depthTabGlass: { ...StyleSheet.absoluteFillObject, right: -9, zIndex: -1 },
  workspaceTabContent: { zIndex: 1, gap: 7 },
  workspaceTabLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  workspaceNativeTabLabel: { width: 96, textAlign: 'center', transform: [{ rotate: '90deg' }], marginVertical: 37 },
  workspaceTitle: { fontSize: 19 },
  workspaceTabs: {
    flexDirection: 'row', gap: 3, padding: 4, marginHorizontal: 16, marginTop: 14,
    borderRadius: 12, backgroundColor: '#111214', borderWidth: 1, borderColor: '#ffffff14',
  },
  workspaceTab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderRadius: 8 },
  workspaceTabActive: { backgroundColor: Colors.accent.blueSurface },
  workspaceTabText: { color: Colors.text.secondary, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  workspaceTabTextActive: { color: Colors.orb.idle.light },
  workspaceNotificationDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.orb.idle.light, marginTop: 3 },
  workspaceUnreadDot: { position: 'absolute', top: -2, right: -4, width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.orb.idle.light },
  workspaceBody: { padding: 16, gap: 12 },
  workspaceSectionTitle: { color: Colors.text.primary, fontSize: 13, fontWeight: '700', marginTop: 5 },
  workspaceCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12,
    borderWidth: 1, borderColor: '#ffffff14', backgroundColor: '#141518',
  },
  workspaceCardBody: { flex: 1, minWidth: 0, gap: 4 },
  workspaceCardTitle: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  workspaceMeta: { color: Colors.text.tertiary, fontSize: 12, lineHeight: 18 },
  workspaceCurrent: { color: Colors.orb.idle.light, fontSize: 11, fontWeight: '700' },
  workspaceLayoutBody: { paddingTop: 19, paddingBottom: 24, gap: 18 },
  workspaceLayout: {
    padding: 5, borderRadius: 16, borderWidth: 1, borderColor: '#ffffff26', backgroundColor: '#141518',
  },
  workspaceLayoutCurrent: {
    ...layoutSelection,
    backgroundColor: '#141d2b',
  },
  workspaceLayoutPreview: {
    width: '100%', aspectRatio: 1.5, overflow: 'hidden', borderRadius: 11, backgroundColor: '#090b0f',
  },
  workspaceLayoutCaption: {
    minHeight: 46, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
  },
  workspaceLayoutTitle: { color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  workspaceLayoutBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 12, backgroundColor: Colors.accent.blueLight,
  },
  layoutOverlay: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layoutBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    ...(Platform.OS === 'web' ? { backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' } : {}),
  } as any,
  layoutPanel: {
    width: '100%',
    maxWidth: 740,
    maxHeight: '100%',
    borderWidth: 1,
    borderColor: '#2b2d31',
    borderRadius: 20,
    backgroundColor: '#08090a',
    padding: 24,
  },
  layoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  layoutTitle: { color: Colors.text.primary, fontSize: 23, fontWeight: '700', letterSpacing: -0.5 },
  layoutScroll: { flexGrow: 0 },
  layoutOptions: {
    flexDirection: 'row',
    gap: 16,
  },
  layoutOptionsStacked: { flexDirection: 'column' },
  layoutOption: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  layoutPreview: {
    width: '100%',
    aspectRatio: DESK_PREVIEW_ASPECT_RATIO,
    borderWidth: 1,
    borderColor: '#292c31',
    borderRadius: 11,
    backgroundColor: '#111317',
    overflow: 'hidden',
  },
  layoutPreviewCurrent: layoutSelection,
  layoutPreviewImage: { width: '100%', height: '100%' },
  layoutCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  layoutName: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  layoutDetail: { color: Colors.text.secondary, fontSize: 12 },
  tabHidden: {
    transform: [{ translateY: TAB_Y_OFFSET }, { translateX: 60 }],
    opacity: 0,
  } as any,
  tabInner: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: '100%',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 1.5,
    // Rotate text vertically (web only — RN doesn't support multi-line rotated reliably)
    ...(Platform.OS === 'web' ? ({
      writingMode: 'vertical-rl',
      textOrientation: 'mixed',
    } as any) : {}),
  } as any,
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#3B82F6',
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
  } as any,

  // ── Slide-out panel ───────────────────────────────────────────────
  panel: {
    ...fixedPos,
    top: 0,
    right: 0,
    bottom: 0,
    width: PANEL_WIDTH,
    backgroundColor: Colors.surface.card,
    borderLeftWidth: 1,
    borderLeftColor: Colors.surface.cardBorder,
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    shadowColor: '#000',
    shadowOffset: { width: -8, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    ...(Platform.OS === 'web' ? ({
      transition: 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)',
    } as any) : {}),
  } as any,
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surface.cardBorder,
  },
  panelHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text.primary,
    letterSpacing: -0.2,
  } as any,
  panelCountBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(59,130,246,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.35)',
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#60A5FA',
  } as any,
  panelClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  } as any,
  panelBody: {
    flex: 1,
  },
  panelBodyContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardWrap: {
    width: '100%',
    position: 'relative',
  },
  cardWrapBusy: {
    opacity: 0.55,
  },
  cardBusyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: 'rgba(59,130,246,0.85)',
    borderBottomLeftRadius: 10,
    borderTopRightRadius: 12,
  },
  cardBusyText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  } as any,
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  toastSuccess: {
    backgroundColor: 'rgba(52, 199, 89, 0.10)',
    borderColor: 'rgba(52, 199, 89, 0.35)',
  },
  toastError: {
    backgroundColor: 'rgba(255, 59, 48, 0.10)',
    borderColor: 'rgba(255, 59, 48, 0.35)',
  },
  toastText: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  } as any,
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xxl,
    gap: 8,
  },
  emptyHeadline: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 6,
  } as any,
  emptyBody: {
    color: Colors.text.tertiary,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
    maxWidth: 360,
  },
  panelFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.surface.cardBorder,
    backgroundColor: Colors.background.elevated,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  } as any,
  panelFooterText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text.secondary,
    letterSpacing: 0.2,
  } as any,
});
