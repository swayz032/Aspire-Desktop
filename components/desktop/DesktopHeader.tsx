import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PageErrorBoundary } from '@/components/PageErrorBoundary';
import { View, Text, StyleSheet, Pressable, Platform, ScrollView, Animated, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors } from '@/constants/tokens';
import { CanvasToggle } from '@/components/canvas/CanvasToggle';
import { useSupabase, useTenant } from '@/providers';
import { getInitials, getAvatarColor } from '@/utils/avatar';
import { SettingsPanel, SettingsSectionId } from '@/components/settings/SettingsPanel';
import {
  subscribeIncomingVideoCall,
  showIncomingVideoCall,
  getIncomingVideoCallState,
  type VideoCallInvitation,
} from '@/lib/incomingVideoCallStore';
import { useDynamicAuthorityQueue } from '@/lib/authorityQueueStore';
import { useBackendConnected, useDeviceOnline } from '@/lib/connectivityStore';
import { stripLegalSuffixes } from '@/lib/businessName';
import AspireLivingIsland from './AspireLivingIsland';
import { AspireGlassLayer } from './AspireDepthGlass';
import { useProactiveReview } from '@/components/proactive/ProactiveProvider';

interface Notification {
  id: string;
  type: 'activity' | 'approval' | 'system';
  title: string;
  message: string;
  time: string;
  read: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
}

// Notifications are fetched from Supabase (inbox_items, approval_requests)
// Start empty — populated via real-time subscriptions or polling
const INITIAL_NOTIFICATIONS: Notification[] = [];

interface ProfileMenuItem {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  section?: string;
  badge?: string;
  destructive?: boolean;
}

const PROFILE_MENU: ProfileMenuItem[] = [
  { id: 'account', label: 'Account Settings', icon: 'person-circle-outline', section: 'account' },
  { id: 'billing', label: 'Billing & Plans', icon: 'card-outline', section: 'account', badge: 'Pro' },
  { id: 'security', label: 'Security', icon: 'shield-checkmark-outline', section: 'account' },
  { id: 'preferences', label: 'Preferences', icon: 'options-outline', section: 'preferences' },
  { id: 'appearance', label: 'Appearance', icon: 'color-palette-outline', section: 'preferences' },
  { id: 'notifications', label: 'Notification Settings', icon: 'notifications-outline', section: 'preferences' },
  { id: 'help', label: 'Help & Support', icon: 'help-circle-outline', section: 'support' },
  { id: 'feedback', label: 'Send Feedback', icon: 'chatbox-ellipses-outline', section: 'support' },
  { id: 'signout', label: 'Sign Out', icon: 'log-out-outline', destructive: true, section: 'signout' },
];

export type DesktopHeaderPanel = 'none' | 'suite' | 'notifications' | 'profile';

interface DesktopHeaderProps {
  businessName?: string;
  role?: string;
  suiteId?: string;
  hideSearch?: boolean;
  homeIsland?: boolean;
  depth?: boolean;
  dockPanels?: {
    state: [DesktopHeaderPanel, React.Dispatch<React.SetStateAction<DesktopHeaderPanel>>];
    bottom: number;
  };
  renderWorkspace?: (notifications: { unreadCount: number; renderPanel: (onSelect: () => void) => React.ReactNode }) => React.ReactNode;
}

function DesktopHeaderInner({
  businessName: businessNameProp,
  role: roleProp,
  suiteId: suiteIdProp,
  hideSearch,
  homeIsland = false,
  depth = false,
  dockPanels,
  renderWorkspace,
}: DesktopHeaderProps) {
  const { session, signOut } = useSupabase();
  const { tenant } = useTenant();
  const router = useRouter();
  const { height: viewportHeight } = useWindowDimensions();
  const proactive = useProactiveReview();
  const [viewportWidth, setViewportWidth] = useState(() =>
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.innerWidth : 1440,
  );
  const [bootstrapIdentity, setBootstrapIdentity] = useState<{
    businessName?: string;
    suiteDisplayId?: string;
    officeDisplayId?: string;
  } | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem('aspire.bootstrap.identity');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      setBootstrapIdentity({
        businessName: parsed.businessName || undefined,
        suiteDisplayId: parsed.suiteDisplayId || undefined,
        officeDisplayId: parsed.officeDisplayId || undefined,
      });
    } catch {
      // Ignore malformed cache.
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Derive display values from auth context, falling back to props, then defaults
  const businessNameRaw = businessNameProp || tenant?.businessName || bootstrapIdentity?.businessName || 'Your Business';
  const businessName = stripLegalSuffixes(businessNameRaw) || businessNameRaw;
  const role = roleProp || tenant?.role || 'Founder';
  const suiteDisplayId = tenant?.displayId || bootstrapIdentity?.suiteDisplayId || '';
  const officeDisplayId = tenant?.officeDisplayId || bootstrapIdentity?.officeDisplayId || '';
  const userName = tenant?.ownerName || session?.user?.user_metadata?.full_name || 'User';

  // Initials-based avatar (replaces stock photo)
  const userInitials = useMemo(() => getInitials(userName), [userName]);
  const avatarColor = useMemo(() => getAvatarColor(userName), [userName]);

  // Time-of-day greeting with formal name
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    let timeGreeting: string;
    if (hour >= 5 && hour < 12) timeGreeting = 'Good morning';
    else if (hour >= 12 && hour < 17) timeGreeting = 'Good afternoon';
    else if (hour >= 17 && hour < 21) timeGreeting = 'Good evening';
    else timeGreeting = 'Good night';

    // Formal name: Mr./Ms. LastName or first name if gender unknown
    const ownerName = tenant?.ownerName || '';
    const gender = tenant?.gender || null;
    if (!ownerName.trim()) return timeGreeting;
    const parts = ownerName.trim().split(/\s+/);
    const lastName = parts.length > 1 ? parts[parts.length - 1] : parts[0];
    const firstName = parts[0];
    let formalName: string;
    if (gender === 'male') formalName = `Mr. ${lastName}`;
    else if (gender === 'female') formalName = `Ms. ${lastName}`;
    else formalName = firstName;
    return `${timeGreeting}, ${formalName}`;
  }, [tenant]);

  // Suite identity label (replaces "Founder" role)
  const suiteIdentity = useMemo(() => {
    const suitePart = suiteDisplayId ? `Suite ${suiteDisplayId}` : 'Suite Pending';
    const officePart = officeDisplayId ? `Office ${officeDisplayId}` : 'Office Pending';
    return `${suitePart} \u00b7 ${officePart}`;
  }, [suiteDisplayId, officeDisplayId]);
  const isCompactHeader = viewportWidth < 1024;
  const isTabletHeader = viewportWidth < 800;
  const showSuiteIdentity = viewportWidth >= 1000;
  // Keep existing sizing on other pages. Compact the suite label only beside the homepage island.
  const suiteToggleMaxWidth = homeIsland && Platform.OS === 'web'
    ? (viewportWidth < 1160 ? 140 : viewportWidth < 1450 ? 220 : viewportWidth < 1600 ? 300 : 360)
    : (isTabletHeader ? 220 : isCompactHeader ? 280 : 360);
  const searchPlaceholderText = isTabletHeader ? 'Search' : 'Search or press ⌘K';

  // S3-M8: Backend connectivity status + device network state (Wave 2C)
  const backendConnected = useBackendConnected();
  const deviceOnline = useDeviceOnline();

  const localPanels = useState<DesktopHeaderPanel>('none');
  const [activePanel, setActivePanel] = dockPanels?.state ?? localPanels;
  const closeOnEscape = Boolean(dockPanels);
  const [notifications, setNotifications] = useState<Notification[]>(INITIAL_NOTIFICATIONS);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');

  // Settings panel overlay state
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>('account');

  const openSettings = (section: SettingsSectionId) => {
    setSettingsSection(section);
    setSettingsVisible(true);
  };
  const closeSettings = () => setSettingsVisible(false);

  // Subscribe to incoming video call store — inject notification into bell panel
  useEffect(() => {
    const unsubscribe = subscribeIncomingVideoCall((videoState) => {
      if (videoState.visible && videoState.invitation && videoState.invitation.status === 'pending') {
        setNotifications(prev => {
          if (prev.some(n => n.id === videoState.invitation!.id)) return prev;
          return [{
            id: videoState.invitation!.id,
            type: 'activity' as const,
            title: 'Video Conference Invitation',
            message: `${videoState.invitation!.inviterName} from Suite ${videoState.invitation!.inviterSuiteDisplayId} is inviting you`,
            time: 'Just now',
            read: false,
            icon: 'videocam' as keyof typeof Ionicons.glyphMap,
            iconColor: '#22C55E',
            iconBg: 'rgba(34, 197, 94, 0.15)',
          }, ...prev];
        });
      }
      if (!videoState.visible && videoState.invitation === null) {
        setNotifications(prev => prev.map(n =>
          n.icon === 'videocam' ? { ...n, read: true } : n
        ));
      }
    });
    return unsubscribe;
  }, []);

  // Authority queue notifications — driven by realtime store
  const authorityItems = useDynamicAuthorityQueue();
  useEffect(() => {
    setNotifications(prev => {
      const nonApproval = prev.filter(n => n.type !== 'approval');
      const approvalNotifs: Notification[] = authorityItems.slice(0, 20).map((a) => ({
        id: `approval-${a.id}`,
        type: 'approval' as const,
        title: a.draftSummary || a.title || 'Pending Approval',
        message: `${a.assignedAgent || a.staffRole || 'Agent'} requests ${(a.riskTier || 'YELLOW').toUpperCase()} tier action`,
        time: a.timestamp ? new Date(a.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now',
        read: prev.find(n => n.id === `approval-${a.id}`)?.read ?? false,
        icon: 'shield-checkmark' as keyof typeof Ionicons.glyphMap,
        iconColor: a.riskTier === 'red' ? '#EF4444' : a.riskTier === 'yellow' ? '#F59E0B' : '#22C55E',
        iconBg: a.riskTier === 'red' ? 'rgba(239,68,68,0.15)' : a.riskTier === 'yellow' ? 'rgba(245,158,11,0.15)' : 'rgba(34,197,94,0.15)',
      }));
      return [...approvalNotifs, ...nonApproval];
    });
  }, [authorityItems]);

  const reviewNotice = proactive.state?.notice;
  const displayNotifications = useMemo(() => reviewNotice ? [{
    id: 'proactive-finn-review', type: 'activity' as const, title: 'Finn’s finance briefing is ready',
    message: 'Open the review of your Finance Hub sample.',
    time: new Date(reviewNotice.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    read: !reviewNotice.unread, icon: 'document-text-outline' as const,
    iconColor: '#7DAFFF', iconBg: 'rgba(59, 130, 246, 0.16)',
  }, ...notifications] : notifications, [notifications, reviewNotice]);
  const unreadCount = useMemo(() => displayNotifications.filter(n => !n.read).length, [displayNotifications]);

  const filteredNotifications = useMemo(() => {
    if (notifFilter === 'unread') return displayNotifications.filter(n => !n.read);
    return displayNotifications;
  }, [displayNotifications, notifFilter]);

  const togglePanel = (panel: DesktopHeaderPanel) => {
    setActivePanel(prev => prev === panel ? 'none' : panel);
  };

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    proactive.acknowledge();
  };

  const markRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  // Profile panel open/close animation (opacity + translateY)
  const profilePanelAnim = useRef(new Animated.Value(0)).current;
  const profilePanelVisible = activePanel === 'profile';

  useEffect(() => {
    if (profilePanelVisible) {
      Animated.timing(profilePanelAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: false,
      }).start();
    } else {
      profilePanelAnim.setValue(0);
    }
  }, [profilePanelVisible]);

  useEffect(() => {
    if (Platform.OS !== 'web' || activePanel === 'none') return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target && !target.closest('[data-header-panel]')) {
        setActivePanel('none');
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePanel('none');
    };
    document.addEventListener('click', handleClickOutside);
    if (closeOnEscape) document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [activePanel, closeOnEscape, setActivePanel]);

  const renderNotificationPanel = (onWorkspaceSelect?: () => void) => (
    <View style={onWorkspaceSelect ? s.workspaceNotificationPanel : s.panelDropdown} {...(Platform.OS === 'web' ? { 'data-header-panel': 'true' } as any : {})}>
      <View style={s.panelHeader}>
        <Text style={s.panelTitle}>Notifications</Text>
        {unreadCount > 0 && (
          <Pressable onPress={markAllRead} style={({ hovered }: any) => [s.markAllBtn, hovered && s.markAllBtnHover]}>
            <Text style={s.markAllText}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      <View style={s.filterRow}>
        {(['all', 'unread'] as const).map(f => (
          <Pressable
            key={f}
            onPress={() => setNotifFilter(f)}
            style={[s.filterChip, notifFilter === f && s.filterChipActive]}
          >
            <Text style={[s.filterChipText, notifFilter === f && s.filterChipTextActive]}>
              {f === 'all' ? 'All' : `Unread (${unreadCount})`}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={s.panelDivider} />

      <ScrollView style={onWorkspaceSelect ? s.workspaceNotificationList : s.notifScroll} showsVerticalScrollIndicator={false}>
        {filteredNotifications.length === 0 ? (
          <View style={s.emptyState}>
            <Ionicons name="checkmark-done-circle" size={40} color="#2C2C2E" />
            <Text style={s.emptyTitle}>All caught up</Text>
            <Text style={s.emptySubtitle}>No unread notifications</Text>
          </View>
        ) : (
          filteredNotifications.map((notif) => (
            <Pressable
              key={notif.id}
              onPress={() => {
                markRead(notif.id);
                if (notif.id === 'proactive-finn-review') proactive.openBriefing();
                if (notif.icon === 'videocam') {
                  const currentState = getIncomingVideoCallState();
                  if (currentState.invitation && currentState.invitation.id === notif.id && currentState.invitation.status === 'pending') {
                    showIncomingVideoCall(currentState.invitation);
                  }
                }
                if (onWorkspaceSelect) onWorkspaceSelect();
                else setActivePanel('none');
              }}
              style={({ hovered }: any) => [
                s.notifItem,
                !notif.read && s.notifItemUnread,
                hovered && s.notifItemHover,
              ]}
            >
              <View style={[s.notifIcon, { backgroundColor: notif.iconBg }]}>
                <Ionicons name={notif.icon} size={16} color={notif.iconColor} />
              </View>
              <View style={s.notifContent}>
                <View style={s.notifTopRow}>
                  <Text style={[s.notifTitle, !notif.read && s.notifTitleUnread]} numberOfLines={1}>
                    {notif.title}
                  </Text>
                  <Text style={s.notifTime}>{notif.time}</Text>
                </View>
                <Text style={s.notifMessage} numberOfLines={2}>{notif.message}</Text>
              </View>
              {!notif.read && <View style={s.unreadDot} />}
            </Pressable>
          ))
        )}
      </ScrollView>

      {!onWorkspaceSelect && <>
        <View style={s.panelDivider} />
        <Pressable style={({ hovered }: any) => [s.panelFooterBtn, hovered && s.panelFooterBtnHover]}>
          <Text style={s.panelFooterText}>View All Notifications</Text>
          <Ionicons name="arrow-forward" size={14} color="#3B82F6" />
        </Pressable>
      </>}
    </View>
  );

  const renderProfilePanel = () => {
    let lastSection = '';

    const animatedStyle = {
      opacity: profilePanelAnim,
      transform: [
        {
          translateY: profilePanelAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [dockPanels ? 8 : -8, 0],
          }),
        },
      ],
    };

    return (
      <Animated.View
        style={[s.panelDropdown, s.profileDropdown, dockPanels && s.dockDropdown, dockPanels && s.dockProfileDropdown, animatedStyle]}
        {...(Platform.OS === 'web' ? { 'data-header-panel': 'true' } as any : {})}
      >
        {/* --- Profile header: avatar + identity --- */}
        <View
          style={s.profileHeader}
          accessibilityRole="summary"
          accessibilityLabel={`Profile for ${userName}, role ${role}`}
        >
          <View style={[s.profileHeaderRing, { borderColor: avatarColor }]}>
            <View style={[s.profileHeaderAvatar, { backgroundColor: `${avatarColor}18` }]}>
              <Text
                style={[s.profileHeaderInitials, { color: avatarColor }]}
                accessibilityElementsHidden
              >
                {userInitials}
              </Text>
            </View>
          </View>
            <View style={s.profileHeaderInfo}>
              <Text style={s.profileHeaderName} numberOfLines={1} testID="desktop-profile-name">{userName}</Text>
              <Text style={s.profileHeaderSub}>Manage your account</Text>
            </View>
          <View style={s.profileBadge}>
            <Text style={s.profileBadgeText}>{role}</Text>
          </View>
        </View>

        <View style={s.panelDivider} accessibilityElementsHidden />

        {/* --- Menu items --- */}
        <ScrollView style={s.profileScroll} showsVerticalScrollIndicator={false}>
          {PROFILE_MENU.map((item) => {
            const showDivider = lastSection !== '' && lastSection !== item.section;
            lastSection = item.section || '';
            return (
              <React.Fragment key={item.id}>
                {showDivider && (
                  <View style={s.menuSectionDivider} accessibilityElementsHidden />
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  style={({ hovered, pressed }: any) => [
                    s.profileMenuItem,
                    hovered && !item.destructive && s.profileMenuItemHover,
                    hovered && item.destructive && s.profileMenuItemDestructiveHover,
                    pressed && s.profileMenuItemPressed,
                  ]}
                  onPress={async () => {
                    if (item.id === 'signout') {
                      try { await signOut(); } catch {}
                      setActivePanel('none');
                      router.replace('/(auth)/login' as any);
                      return;
                    }
                    setActivePanel('none');
                    openSettings(item.id as SettingsSectionId);
                  }}
                >
                  <View style={s.profileMenuLeft}>
                    <View style={[
                      s.menuIconWrap,
                      item.destructive && s.menuIconWrapDestructive,
                    ]}>
                      <Ionicons
                        name={item.icon}
                        size={18}
                        color={item.destructive ? '#ef4444' : Colors.text.tertiary}
                      />
                    </View>
                    <Text
                      style={[
                        s.profileMenuLabel,
                        item.destructive && s.profileMenuLabelDestructive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </View>
                  {item.badge ? (
                    <View style={s.menuBadge}>
                      <Text style={s.menuBadgeText}>{item.badge}</Text>
                    </View>
                  ) : !item.destructive ? (
                    <Ionicons name="chevron-forward" size={14} color={Colors.text.disabled} />
                  ) : null}
                </Pressable>
              </React.Fragment>
            );
          })}
          {/* Bottom breathing room */}
          <View style={{ height: 6 }} />
        </ScrollView>
      </Animated.View>
    );
  };

  return (
    <>
    <View pointerEvents={depth ? 'box-none' : 'auto'} style={[s.container, depth && s.depthHeader]} testID="desktop-header">
      <View style={s.leftSection} />

      <View style={[s.centerSection, homeIsland && viewportWidth < 1100 ? { marginLeft: -290 } : homeIsland && viewportWidth < 1450 ? { marginLeft: -275 } : homeIsland && viewportWidth < 1600 ? { marginLeft: -260 } : null, depth && s.depthIsland]}>
        {homeIsland && Platform.OS === 'web' && (depth || viewportWidth >= 1024) ? (
          <AspireLivingIsland depth={depth} />
        ) : !hideSearch ? (
          <Pressable
            style={({ hovered }: any) => [s.searchBar, hovered && s.searchBarHover]}
            testID="desktop-header-search-bar"
            accessibilityLabel={searchPlaceholderText}
          >
            <Ionicons name="search" size={16} color={Colors.text.tertiary} />
            <Text style={s.searchPlaceholder}>Search or press ⌘K</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={s.rightSection}>
        {!depth && (
        <View style={s.panelWrapper} {...(Platform.OS === 'web' ? { 'data-header-panel': 'true' } as any : {})}>
          <Pressable
            onPress={() => togglePanel('suite')}
            style={({ hovered }: any) => [
              s.suiteToggle,
              { maxWidth: suiteToggleMaxWidth },
              hovered && s.suiteToggleHover,
              activePanel === 'suite' && s.suiteToggleActive,
            ]}
            testID="desktop-suite-toggle"
            accessibilityLabel={businessName}
            {...(Platform.OS === 'web' ? { title: businessName } as any : {})}
          >
            <View style={s.companyInfo}>
              <View style={s.statusRow}>
                <View style={[s.statusDot, !deviceOnline ? s.statusDotOffline : !backendConnected ? s.statusDotDegraded : undefined]} />
                <Text
                  style={s.businessName}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  testID="desktop-header-business-name"
                  {...(Platform.OS === 'web' ? { title: businessName } as any : {})}
                >
                  {businessName}
                </Text>
                {!deviceOnline && (
                  <Text style={s.connectivityLabel}>Offline</Text>
                )}
                {deviceOnline && !backendConnected && (
                  <Text style={s.connectivityLabel}>Server unavailable</Text>
                )}
              </View>
              {showSuiteIdentity ? (
                <Text style={s.roleText} numberOfLines={1} ellipsizeMode="tail">{suiteIdentity}</Text>
              ) : null}
            </View>
            <Ionicons
              name={activePanel === 'suite' ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={Colors.text.tertiary}
              style={{ marginLeft: 6 }}
            />
          </Pressable>

          {activePanel === 'suite' && (
            <View style={s.suiteDropdown}>
              <View style={s.sdHeader}>
                <Text style={s.sdHeaderText}>Your Suites</Text>
              </View>
              <Pressable
                style={({ hovered }: any) => [s.sdItem, s.sdItemActive, hovered && s.sdItemHover]}
                onPress={() => setActivePanel('none')}
              >
                <View style={s.sdItemLeft}>
                  <View style={[s.suiteIcon, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
                    <Ionicons name="business" size={14} color="#3B82F6" />
                  </View>
                  <View>
                    <Text style={s.sdItemTitle}>{businessName}</Text>
                    <Text style={s.sdItemSub}>Suite {suiteDisplayId || '—'} · Office {officeDisplayId || '—'}</Text>
                  </View>
                </View>
                <Ionicons name="checkmark" size={16} color="#3B82F6" />
              </Pressable>
              <View style={s.panelDivider} />
              <Pressable
                style={({ hovered }: any) => [s.sdItem, hovered && s.sdItemHover]}
                onPress={() => setActivePanel('none')}
              >
                <View style={s.sdItemLeft}>
                  <View style={[s.suiteIcon, { backgroundColor: 'rgba(34, 197, 94, 0.12)' }]}>
                    <Ionicons name="add" size={16} color="#22c55e" />
                  </View>
                  <View>
                    <Text style={[s.sdItemTitle, { color: '#22c55e' }]}>Add Suite</Text>
                    <Text style={s.sdItemSub}>Register a new company</Text>
                  </View>
                </View>
              </Pressable>
            </View>
          )}
        </View>
        )}

        {!depth && <CanvasToggle />}

        {!dockPanels && <>
        <View style={s.panelWrapper} {...(Platform.OS === 'web' ? { 'data-header-panel': 'true' } as any : {})}>
          <Pressable
            onPress={() => togglePanel('notifications')}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            style={({ pressed, hovered }: any) => [
              s.iconButton,
              hovered && s.iconButtonHover,
              pressed && s.iconButtonPressed,
              activePanel === 'notifications' && s.iconButtonActive,
              depth && s.depthBubble,
            ]}
          >
            {depth && <View pointerEvents="none" style={s.depthGlass}><AspireGlassLayer radius={18} /></View>}
            <Ionicons name="notifications" size={18} color={activePanel === 'notifications' ? '#3B82F6' : Colors.text.secondary} />
            {unreadCount > 0 && (
              <View style={s.notificationBadge}>
                {unreadCount > 0 && <Text style={s.badgeCount}>{unreadCount > 9 ? '9+' : unreadCount}</Text>}
              </View>
            )}
          </Pressable>
          {activePanel === 'notifications' && renderNotificationPanel()}
        </View>

        <View style={s.panelWrapper} {...(Platform.OS === 'web' ? { 'data-header-panel': 'true' } as any : {})}>
          <Pressable
            onPress={() => togglePanel('profile')}
            style={({ pressed, hovered }: any) => [
              s.profileButton,
              hovered && s.profileButtonHover,
              pressed && s.profileButtonPressed,
              activePanel === 'profile' && s.profileButtonActive,
              depth && s.depthBubble,
            ]}
            testID="desktop-profile-button"
            accessibilityLabel={depth ? 'Profile' : undefined}
            accessibilityRole={depth ? 'button' : undefined}
          >
            {depth && <View pointerEvents="none" style={s.depthGlass}><AspireGlassLayer radius={18} /></View>}
            <View style={[s.profileRing, { borderColor: avatarColor }, activePanel === 'profile' && s.profileRingActive]}>
              <View style={[s.profileImagePlaceholder, { backgroundColor: `${avatarColor}25` }]}>
                <Text style={[s.profileImageInitials, { color: avatarColor }]} testID="desktop-header-avatar-initials">{userInitials}</Text>
              </View>
            </View>
          </Pressable>
          {activePanel === 'profile' && renderProfilePanel()}
        </View>
        </>}
      </View>
    </View>
    {dockPanels && activePanel === 'profile' && (
      <View pointerEvents="box-none" style={[s.dockPanelPosition, {
        bottom: dockPanels.bottom,
        maxHeight: viewportHeight - dockPanels.bottom - 12,
      }]} testID="depth-dock-panel">
        {renderProfilePanel()}
      </View>
    )}
    {renderWorkspace?.({ unreadCount, renderPanel: renderNotificationPanel })}
    <SettingsPanel
      visible={settingsVisible}
      onClose={closeSettings}
      initialSection={settingsSection}
    />
    </>
  );
}

const PANEL_BG = '#131315';
const PANEL_BORDER = 'rgba(255,255,255,0.07)';
const PANEL_SHADOW = '0 16px 48px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.04)';
const TRANSITION_FAST = 'all 0.15s ease-out';

const s = StyleSheet.create({
  depthHeader: { backgroundColor: 'transparent', paddingHorizontal: 16, height: 62 },
  depthIsland: { width: 264, marginLeft: -132, zIndex: 210 },
  depthBubble: { backgroundColor: 'transparent', borderColor: 'transparent', position: 'relative', zIndex: 0, borderRadius: 22 },
  depthGlass: { ...StyleSheet.absoluteFillObject, zIndex: -1 },
  dockPanelPosition: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 220 },
  dockDropdown: { position: 'relative', top: 0, marginTop: 0, width: '100%', maxWidth: 380, flexShrink: 1 },
  dockProfileDropdown: { maxWidth: 300 },
  workspaceNotificationPanel: { flex: 1, margin: 16, borderRadius: 12, backgroundColor: PANEL_BG, borderWidth: 1, borderColor: PANEL_BORDER, overflow: 'hidden' },
  workspaceNotificationList: { flex: 1 },
  container: {
    height: 56,
    backgroundColor: Colors.background.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    gap: 16,
    zIndex: 100,
    position: 'relative', // required for absolute-positioned centerSection
  },
  leftSection: { flex: 1, minWidth: 0 },
  // Center search is absolutely positioned at the viewport horizontal midpoint
  // so its placement is independent of left/right cluster widths. Without this,
  // the search visually shifts toward whichever side has fewer pixels of content.
  centerSection: {
    position: 'absolute',
    left: '50%' as unknown as number,
    top: 0,
    bottom: 0,
    width: 480,
    marginLeft: -240, // -width/2 — centers around left:50%
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'box-none' as any,
  } as any,
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.input,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
    gap: 10,
    width: '100%',
    maxWidth: 480,
    minWidth: 0,
    ...(Platform.OS === 'web' ? { transition: TRANSITION_FAST, cursor: 'pointer' } : {}),
  } as any,
  searchBarHover: {
    borderColor: '#3C3C3E',
    backgroundColor: '#1E1E20',
  },
  searchPlaceholder: {
    fontSize: 13,
    color: Colors.text.tertiary,
  },
  rightSection: {
    flexGrow: 0,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    minWidth: 0,
  },

  panelWrapper: {
    position: 'relative',
    zIndex: 200,
    minWidth: 0,
  },

  suiteToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    minWidth: 0,
    ...(Platform.OS === 'web' ? { transition: TRANSITION_FAST, cursor: 'pointer' } : {}),
  } as any,
  suiteToggleHover: { backgroundColor: '#141416', borderColor: '#2C2C2E' },
  suiteToggleActive: { backgroundColor: '#141416', borderColor: '#3C3C3E' },
  companyInfo: { alignItems: 'flex-end', flexShrink: 1, minWidth: 0, maxWidth: '100%' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0, maxWidth: '100%' },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#34d399' },
  statusDotOffline: { backgroundColor: '#ef4444' },
  statusDotDegraded: { backgroundColor: '#f59e0b' },
  connectivityLabel: { fontSize: 10, color: '#ef4444', fontWeight: '500', marginLeft: 4 },
  businessName: { fontSize: 14, fontWeight: '600', color: Colors.text.primary, flexShrink: 1, maxWidth: '100%' },
  roleText: { fontSize: 12, color: Colors.text.tertiary, marginTop: 2, flexShrink: 1, maxWidth: '100%' },

  suiteDropdown: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 6,
    width: 280,
    backgroundColor: PANEL_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    overflow: 'hidden',
    paddingBottom: 6,
    ...(Platform.OS === 'web' ? { boxShadow: PANEL_SHADOW } : {}),
  } as any,
  sdHeader: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  sdHeaderText: { fontSize: 11, fontWeight: '600', color: '#6e6e73', textTransform: 'uppercase', letterSpacing: 0.5 },
  sdItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 6,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? { transition: 'background-color 0.12s ease-out', cursor: 'pointer' } : {}),
  } as any,
  sdItemActive: { backgroundColor: 'rgba(59, 130, 246, 0.08)' },
  sdItemHover: { backgroundColor: 'rgba(255,255,255,0.04)' },
  sdItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  suiteIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  sdItemTitle: { color: '#f2f2f2', fontSize: 13, fontWeight: '600' },
  sdItemSub: { color: '#6e6e73', fontSize: 11, marginTop: 1 },

  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#2C2C2E',
    backgroundColor: '#1C1C1E',
    ...(Platform.OS === 'web' ? { transition: TRANSITION_FAST, cursor: 'pointer' } : {}),
  } as any,
  iconButtonHover: { backgroundColor: '#242426', borderColor: '#3C3C3E' },
  iconButtonPressed: { backgroundColor: '#0a0a0c', transform: [{ scale: 0.95 }] },
  iconButtonActive: { backgroundColor: '#1a1a2e', borderColor: 'rgba(59, 130, 246, 0.3)' },

  notificationBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#1C1C1E',
  },
  badgeCount: {
    fontSize: 9,
    fontWeight: '700',
    color: '#fff',
  },

  profileButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2C2C2E',
    backgroundColor: '#1C1C1E',
    ...(Platform.OS === 'web' ? { transition: TRANSITION_FAST, cursor: 'pointer' } : {}),
  } as any,
  profileButtonHover: { backgroundColor: '#242426', borderColor: '#3C3C3E' },
  profileButtonPressed: { backgroundColor: '#0a0a0c', transform: [{ scale: 0.95 }] },
  profileButtonActive: { borderColor: 'rgba(59, 130, 246, 0.4)' },
  profileRing: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileRingActive: {
    borderColor: '#60A5FA',
  },
  profileImagePlaceholder: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileImageInitials: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  panelDropdown: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 8,
    width: 380,
    backgroundColor: PANEL_BG,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    overflow: 'visible',
    ...(Platform.OS === 'web' ? { boxShadow: PANEL_SHADOW } : {}),
  } as any,
  profileDropdown: {
    width: 300,
    overflow: 'hidden',
    borderRadius: 16,
  },

  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 10,
  },
  panelTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f2f2f2',
    letterSpacing: -0.3,
  },
  markAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    ...(Platform.OS === 'web' ? { transition: 'background-color 0.12s ease-out', cursor: 'pointer' } : {}),
  } as any,
  markAllBtnHover: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
  },

  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterChipActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6e6e73',
  },
  filterChipTextActive: {
    color: '#3B82F6',
  },

  panelDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginHorizontal: 0,
  },

  notifScroll: {
    maxHeight: 340,
  },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    ...(Platform.OS === 'web' ? { transition: 'background-color 0.12s ease-out', cursor: 'pointer' } : {}),
  } as any,
  notifItemUnread: {
    backgroundColor: 'rgba(59, 130, 246, 0.03)',
  },
  notifItemHover: {
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  notifIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  notifContent: {
    flex: 1,
  },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#a1a1a6',
    flex: 1,
    marginRight: 8,
  },
  notifTitleUnread: {
    fontWeight: '600',
    color: '#f2f2f2',
  },
  notifTime: {
    fontSize: 11,
    color: '#48484a',
    flexShrink: 0,
  },
  notifMessage: {
    fontSize: 12,
    color: '#6e6e73',
    lineHeight: 17,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    marginTop: 6,
    flexShrink: 0,
  },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6e6e73',
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#48484a',
  },

  panelFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
    ...(Platform.OS === 'web' ? { transition: 'background-color 0.12s ease-out', cursor: 'pointer' } : {}),
  } as any,
  panelFooterBtnHover: {
    backgroundColor: 'rgba(59, 130, 246, 0.06)',
  },
  panelFooterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3B82F6',
  },

  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 12,
  },
  profileHeaderRing: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileHeaderAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileHeaderInitials: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  profileHeaderInfo: {
    flex: 1,
    gap: 2,
  },
  profileHeaderName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.bright,
    letterSpacing: -0.3,
  },
  /* Subtext below name — replaces removed email line */
  profileHeaderSub: {
    fontSize: 12,
    fontWeight: '400',
    color: Colors.text.muted,
    letterSpacing: 0,
  },
  profileBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(59, 130, 246, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.18)',
  },
  profileBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#3B82F6',
    letterSpacing: 0.2,
  },

  profileScroll: {
    maxHeight: 480,
  },
  /* Lighter section divider with vertical breathing room */
  menuSectionDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    marginHorizontal: 16,
    marginVertical: 4,
  },
  profileMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 6,
    marginVertical: 1,
    borderRadius: 8,
    minHeight: 40, /* Minimum click target for desktop */
    ...(Platform.OS === 'web' ? {
      transition: 'background-color 0.14s ease-out, transform 0.1s ease-out',
      cursor: 'pointer',
    } : {}),
  } as any,
  profileMenuItemHover: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  profileMenuItemDestructiveHover: {
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
  },
  profileMenuItemPressed: {
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  profileMenuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  /* Icon container for consistent alignment */
  menuIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIconWrapDestructive: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
  },
  profileMenuLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.text.secondary,
  },
  profileMenuLabelDestructive: {
    color: '#ef4444',
    fontWeight: '500',
  },
  menuBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
  },
  menuBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3B82F6',
  },
});

export function DesktopHeader(props: any) {
  return (
    <PageErrorBoundary pageName="desktop-header">
      <DesktopHeaderInner {...props} />
    </PageErrorBoundary>
  );
}
