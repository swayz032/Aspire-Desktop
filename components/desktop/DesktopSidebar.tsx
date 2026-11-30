import React, { useEffect, useId, useRef, useState, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, Animated, Image, ScrollView, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, Mask, Path, Rect } from 'react-native-svg';
import { usePathname, useRouter } from 'expo-router';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/tokens';
import { useSidebarState } from '@/lib/uiStore';
import { canAccessTeamWorkspace } from '@/lib/permissions';
import { useTenant } from '@/providers/TenantProvider';
import { PageErrorBoundary } from '@/components/PageErrorBoundary';

const logoSource = require('../../assets/images/aspire-logo-premium.png');
const iconSource = require('../../assets/images/aspire-icon-new.png');

interface SubNavItem {
  id: string;
  label: string;
  route: string;
  ownerOnly?: boolean;
}

interface NavItem {
  id: string;
  label: string;
  icon: NavIconName;
  iconActive: NavIconName;
  route: string;
  activeRoute?: string;
  startsGroup?: boolean;
  subItems?: SubNavItem[];
}

type NavIconName = keyof typeof Ionicons.glyphMap | 'finance-chart' | 'connect-nodes';

export function NavIcon({ name, size, color }: { name: NavIconName; size: number; color: string }) {
  const arrowMask = `sidebar-chart-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  if (name !== 'finance-chart' && name !== 'connect-nodes') return <Ionicons name={name} size={size} color={color} />;

  return <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
    {name === 'finance-chart' ? <>
      <Defs>
        <Mask id={arrowMask} x={0} y={0} width={24} height={24} maskUnits="userSpaceOnUse" maskType="luminance">
          <Rect width={24} height={24} fill="white" />
          <Path d="M5.75 16.25l4.45-4.45 2.85 2.85 5.2-6.15m-4.1 0h4.1v4.1"
            fill="none" stroke="black" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Mask>
      </Defs>
      <Rect x={2.5} y={3} width={19} height={18} rx={4.5} fill={color} mask={`url(#${arrowMask})`} />
    </> : <>
      <Path d="M6.25 12 18.2 5.6M6.25 12l11.95 6.4" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
      <Circle cx={6.25} cy={12} r={4} fill={color} />
      <Circle cx={18.2} cy={5.6} r={3.55} fill={color} />
      <Circle cx={18.2} cy={18.4} r={3.55} fill={color} />
    </>}
  </Svg>;
}

export const navItems: NavItem[] = [
  { id: 'home', label: 'Home', icon: 'home', iconActive: 'home', route: '/(tabs)' },
  {
    id: 'inbox',
    label: 'Inbox Hub',
    icon: 'mail',
    iconActive: 'mail',
    route: Platform.OS === 'web' ? '/inbox/hub' : '/(tabs)/inbox',
    subItems: [
      { id: 'mailbox-setup', label: 'Mailbox Setup', route: '/inbox/setup', ownerOnly: true },
    ]
  },
  {
    // Renamed from "Return Calls" → "Front Desk" per spec §2 / §3 (Front Desk Hub
    // replaces the narrow Return Calls room). Primary route now points to the new
    // hub at /session/front-desk. The legacy /session/calls route is intentionally
    // kept alive (Pass 5 will add a 301 redirect after QA acceptance).
    id: 'calls',
    label: 'Front Desk',
    icon: 'call',
    iconActive: 'call',
    route: '/session/front-desk',
    subItems: [
      { id: 'front-desk-setup', label: 'Front Desk Setup', route: '/session/calls/setup' },
    ]
  },
  { id: 'service', label: 'Service Hub', icon: 'construct', iconActive: 'construct', route: '/service-hub', activeRoute: '/service-hub', startsGroup: true },
  { id: 'finance', label: 'Finance Hub', icon: 'finance-chart', iconActive: 'finance-chart', route: '/finance-hub' },
  { id: 'team', label: 'Team Hub', icon: 'people', iconActive: 'people', route: '/team-workspace' },
  { id: 'connect', label: 'Connect Hub', icon: 'connect-nodes', iconActive: 'connect-nodes', route: '/more/integrations', startsGroup: true },
  { id: 'office-memory', label: 'Office Memory', icon: 'archive', iconActive: 'archive', route: '/office-memory' },
  { id: 'office-store', label: 'Office Store', icon: 'storefront', iconActive: 'storefront', route: '/office-store' },
];

const SIDEBAR_EXPANDED = 240;
const SIDEBAR_COLLAPSED = 64;

interface DesktopSidebarProps {
  expanded?: boolean;
}

function DesktopSidebarInner({ expanded = true }: DesktopSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { toggleSidebar } = useSidebarState();
  const { tenant } = useTenant();
  const { height } = useWindowDimensions();
  const compact = height < 720;
  const scrollMenu = expanded || height < 545;
  const onMore = pathname === '/more' || pathname === '/(tabs)/more';
  const NavList = scrollMenu ? ScrollView : View;
  const navListStyle = [styles.navList, !expanded && styles.navListCollapsed];
  const widthAnim = useRef(new Animated.Value(expanded ? SIDEBAR_EXPANDED : SIDEBAR_COLLAPSED)).current;
  const opacityAnim = useRef(new Animated.Value(expanded ? 1 : 0)).current;
  const [isLogoHovered, setIsLogoHovered] = useState(false);
  const [flyoutFor, setFlyoutFor] = useState<string | null>(null);

  const filteredNavItems = useMemo(() => {
    // In production, team workspace is always visible for authenticated users
    const authUser = tenant ? { id: tenant.id, name: tenant.ownerName, email: tenant.ownerEmail, roleId: (tenant.role?.toLowerCase() ?? 'owner') as any, status: 'active' as const, suiteAccessIds: [tenant.suiteId], lastActiveAt: new Date().toISOString() } : null;
    return navItems.filter(item => {
      if (item.id === 'team') {
        return canAccessTeamWorkspace(authUser, 1);
      }
      return true;
    });
  }, [tenant]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(widthAnim, {
        toValue: expanded ? SIDEBAR_EXPANDED : SIDEBAR_COLLAPSED,
        duration: 200,
        useNativeDriver: false,
      }),
      Animated.timing(opacityAnim, {
        toValue: expanded ? 1 : 0,
        duration: expanded ? 200 : 100,
        useNativeDriver: false,
      }),
    ]).start();
  }, [expanded]);

  const isActive = (route: string) => {
    if (route === '/(tabs)') {
      return pathname === '/' || pathname === '/(tabs)' || pathname === '/(tabs)/index';
    }
    if (route === '/inbox/hub') {
      return pathname === '/inbox' || pathname.startsWith('/inbox/');
    }
    const baseRoute = route.replace('/(tabs)', '');
    return pathname === baseRoute || pathname.startsWith(`${baseRoute}/`);
  };

  const webStyle = Platform.OS === 'web' ? {
    transition: 'width 200ms ease-out',
    width: expanded ? SIDEBAR_EXPANDED : SIDEBAR_COLLAPSED,
  } : {};

  return (
    <Animated.View testID="desktop-sidebar" style={[styles.container, Platform.OS !== 'web' && { width: widthAnim }, webStyle as any]}>
      {/* Logo section with Lovable-style collapse toggle */}
      <View style={[styles.logoSection, !expanded && styles.logoSectionCollapsed]}>
        <Pressable 
          style={styles.logoContainer}
          onHoverIn={() => setIsLogoHovered(true)}
          onHoverOut={() => setIsLogoHovered(false)}
          onPress={expanded ? undefined : toggleSidebar}
        >
          {expanded ? (
            <View style={styles.expandedLogoRow}>
              <View style={styles.logoCenter}>
                <Image
                  source={logoSource}
                  style={[styles.logoImageFull, compact && styles.logoImageCompact]}
                  resizeMode="contain"
                />
              </View>
              {/* Show collapse toggle on hover when expanded */}
              <Pressable
                style={[
                  styles.collapseToggle,
                  { opacity: isLogoHovered ? 1 : 0 } as any
                ]}
                onPress={toggleSidebar}
              >
                <Ionicons name="chevron-back" size={14} color="rgba(255, 255, 255, 0.7)" />
              </Pressable>
            </View>
          ) : (
            <Pressable 
              style={[styles.collapsedLogoContainer, isLogoHovered && styles.collapsedLogoHovered]}
              onPress={toggleSidebar}
            >
              {/* Show real Aspire icon when collapsed */}
              <View style={styles.logoIconWrapper}>
                <Image 
                  source={iconSource}
                  style={styles.logoIcon}
                  resizeMode="contain"
                />
              </View>
              {/* Show expand chevron on hover */}
              {isLogoHovered && (
                <View style={styles.expandChevronBadge}>
                  <Ionicons name="chevron-forward" size={10} color="#fff" />
                </View>
              )}
            </Pressable>
          )}
        </Pressable>
      </View>

      <NavList {...(scrollMenu ? { style: styles.navScroll, contentContainerStyle: navListStyle, showsVerticalScrollIndicator: false }
        : { style: [styles.navScroll, ...navListStyle] })}>
        {filteredNavItems.map((item) => {
          const active = isActive(item.activeRoute ?? item.route);
          const hasSubItems = item.subItems && item.subItems.length > 0;
          const isParentOfActive = hasSubItems && item.subItems!.some(sub => pathname.startsWith(sub.route));
          const showActive = active || isParentOfActive;
          const webProps = Platform.OS === 'web'
            ? { title: expanded ? undefined : item.label, 'aria-current': showActive ? 'page' as const : undefined }
            : {};
          // Collapsed-mode hover flyout: when sidebar is collapsed and this
          // item has sub-pages (e.g. Front Desk → Setup), hovering the icon
          // surfaces a small popover to the right with parent + sub-items.
          // Without this, sub-items are completely invisible in collapsed mode.
          const showFlyout = !expanded && hasSubItems && Platform.OS === 'web';
          const hoverHandlers: any = showFlyout ? {
            onMouseEnter: () => setFlyoutFor(item.id),
            onMouseLeave: () => setFlyoutFor((cur) => (cur === item.id ? null : cur)),
          } : {};
          return (
            <View key={item.id} style={{ position: 'relative' }} {...hoverHandlers}>
              {item.startsGroup && <View style={[styles.navDivider, compact && styles.navDividerCompact]} />}
              <Pressable
                style={({ hovered, pressed }: any) => [
                  styles.navItem,
                  expanded && showActive && styles.navItemActive,
                  !expanded && styles.navItemCollapsed,
                  compact && (expanded ? styles.navItemCompact : styles.navItemCollapsedCompact),
                  !expanded && showActive && styles.navItemCollapsedActive,
                  expanded && !showActive && hovered && styles.navItemHover,
                  !expanded && hovered && styles.navItemCollapsedHover,
                  pressed && styles.navItemPressed,
                ]}
                onPress={() => router.push(item.route as any)}
                accessibilityRole="link"
                accessibilityLabel={item.label}
                {...webProps}
              >
                {expanded ? (
                  <View style={[styles.iconContainer, showActive && styles.iconContainerActive]}>
                    <NavIcon
                      name={showActive ? item.iconActive : item.icon}
                      size={20}
                      color={showActive ? Colors.accent.cyan : Colors.text.secondary}
                    />
                  </View>
                ) : (
                  <View style={styles.collapsedIconContainer}>
                    <NavIcon
                      name={showActive ? item.iconActive : item.icon}
                      size={22}
                      color={showActive ? Colors.accent.cyan : Colors.text.secondary}
                    />
                  </View>
                )}
                {Platform.OS === 'web' ? (
                  <Text 
                    style={[
                      styles.navLabel, 
                      showActive && styles.navLabelActive,
                      { 
                        opacity: expanded ? 1 : 0,
                        width: expanded ? 'auto' : 0,
                        overflow: 'hidden',
                        transition: 'opacity 200ms ease-out, width 200ms ease-out',
                      } as any
                    ]}
                  >
                    {item.label}
                  </Text>
                ) : (
                  <Animated.Text 
                    style={[
                      styles.navLabel, 
                      showActive && styles.navLabelActive,
                      { opacity: opacityAnim }
                    ]}
                    numberOfLines={1}
                  >
                    {expanded ? item.label : ''}
                  </Animated.Text>
                )}
                {showActive && expanded && <View style={styles.activeIndicator} />}
              </Pressable>
              {/* Collapsed-mode flyout: hover the icon to reveal sub-pages */}
              {showFlyout && flyoutFor === item.id && (
                <View style={styles.flyout}>
                  <Pressable
                    style={({ hovered }: any) => [
                      styles.flyoutHeaderRow,
                      hovered && styles.flyoutItemHover,
                    ]}
                    onPress={() => { setFlyoutFor(null); router.push(item.route as any); }}
                  >
                    <NavIcon name={item.iconActive} size={16} color={Colors.accent.cyan} />
                    <Text style={styles.flyoutHeaderText}>{item.label}</Text>
                  </Pressable>
                  <View style={styles.flyoutDivider} />
                  {item.subItems!
                    .filter((subItem) => !subItem.ownerOnly)
                    .map((subItem) => {
                      const subActive = pathname.startsWith(subItem.route);
                      return (
                        <Pressable
                          key={subItem.id}
                          style={({ hovered }: any) => [
                            styles.flyoutItem,
                            subActive && styles.flyoutItemActive,
                            !subActive && hovered && styles.flyoutItemHover,
                          ]}
                          onPress={() => { setFlyoutFor(null); router.push(subItem.route as any); }}
                        >
                          <View style={styles.subNavDot} />
                          <Text style={[styles.flyoutItemText, subActive && styles.flyoutItemTextActive]}>
                            {subItem.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                </View>
              )}
              {/* Sub-items */}
              {expanded && hasSubItems && (showActive || active) && (
                <View style={styles.subNavList}>
                  {item.subItems!
                    .filter((subItem) => !subItem.ownerOnly)
                    .map((subItem) => {
                    const subActive = pathname.startsWith(subItem.route);
                    return (
                      <Pressable
                        key={subItem.id}
                        style={({ hovered }: any) => [
                          styles.subNavItem,
                          subActive && styles.subNavItemActive,
                          !subActive && hovered && styles.subNavItemHover,
                        ]}
                        onPress={() => router.push(subItem.route as any)}
                      >
                        <View style={styles.subNavDot} />
                        <Text style={[styles.subNavLabel, subActive && styles.subNavLabelActive]}>
                          {subItem.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}
      </NavList>

      <View style={[styles.footer, !expanded && styles.footerCollapsed]}>
        <View style={[styles.footerDivider, !expanded && styles.footerDividerCollapsed]} />
        <Pressable 
          style={({ hovered }: any) => [
            styles.footerItem, 
            !expanded && styles.footerItemCollapsed,
            hovered && styles.footerItemHover,
          ]}
          onPress={() => router.push('/(tabs)/more' as any)}
          {...(Platform.OS === 'web' && !expanded ? { title: 'More' } : {})}
        >
          <View style={styles.footerIconContainer}>
            <Ionicons name="ellipsis-horizontal-circle" size={18} color={onMore ? Colors.accent.cyan : Colors.text.tertiary} />
          </View>
          {Platform.OS === 'web' ? (
            <Text 
              style={[
                styles.navLabelMuted,
                onMore && styles.navLabelActive,
                { 
                  opacity: expanded ? 1 : 0,
                  width: expanded ? 'auto' : 0,
                  overflow: 'hidden',
                  transition: 'opacity 200ms ease-out, width 200ms ease-out',
                } as any
              ]}
            >
              More
            </Text>
          ) : (
            <Animated.Text 
              style={[styles.navLabelMuted, onMore && styles.navLabelActive, { opacity: opacityAnim }]}
              numberOfLines={1}
            >
              {expanded ? 'More' : ''}
            </Animated.Text>
          )}
        </Pressable>
        <Pressable 
          style={({ hovered }: any) => [
            styles.footerItem, 
            !expanded && styles.footerItemCollapsed,
            hovered && styles.footerItemHover,
          ]}
          onPress={() => router.push('/more/help')}
          accessibilityRole="link"
          accessibilityLabel="Help & Support"
          {...(Platform.OS === 'web' && !expanded ? { title: 'Help & Support' } : {})}
        >
          <View style={styles.footerIconContainer}>
            <Ionicons name="help-circle" size={18} color={Colors.text.tertiary} />
          </View>
          {Platform.OS === 'web' ? (
            <Text 
              style={[
                styles.navLabelMuted,
                { 
                  opacity: expanded ? 1 : 0,
                  width: expanded ? 'auto' : 0,
                  overflow: 'hidden',
                  transition: 'opacity 200ms ease-out, width 200ms ease-out',
                } as any
              ]}
            >
              Help & Support
            </Text>
          ) : (
            <Animated.Text 
              style={[styles.navLabelMuted, { opacity: opacityAnim }]}
              numberOfLines={1}
            >
              {expanded ? 'Help & Support' : ''}
            </Animated.Text>
          )}
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background.primary,
    borderRightWidth: 1,
    borderRightColor: Colors.border.subtle,
    paddingTop: 12,
    paddingBottom: 12,
    justifyContent: 'space-between',
  },
  logoSection: {
    paddingHorizontal: 8,
    marginBottom: 8,
    alignItems: 'center',
  },
  logoSectionCollapsed: {
    paddingHorizontal: 0,
    width: '100%',
  },
  logoContainer: {
    width: '100%',
  },
  expandedLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 12,
    minHeight: 80,
    position: 'relative',
  },
  logoCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImageFull: {
    height: 140,
    width: '100%' as unknown as number,
    maxWidth: 200,
  },
  logoImageCompact: {
    height: 68,
  },
  collapseToggle: {
    position: 'absolute',
    right: 4,
    top: '50%',
    marginTop: -12,
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? {
      transition: 'opacity 150ms ease-out, background-color 150ms ease-out',
      cursor: 'pointer',
    } : {}),
  } as any,
  collapsedLogoContainer: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderRadius: 10,
    ...(Platform.OS === 'web' ? {
      cursor: 'pointer',
      transition: 'all 150ms ease-out',
    } : {}),
  } as any,
  collapsedLogoHovered: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  logoIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  logoIcon: {
    width: 44,
    height: 44,
    marginLeft: 12,
  },
  expandChevronBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(59, 130, 246, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navScroll: {
    flex: 1,
    minHeight: 0,
  },
  navList: {
    gap: 2,
    paddingHorizontal: 8,
  },
  navDivider: {
    height: 1,
    marginHorizontal: 10,
    marginVertical: 7,
    backgroundColor: Colors.border.subtle,
  },
  navDividerCompact: {
    marginVertical: 4,
  },
  navListCollapsed: {
    alignItems: 'center',
    paddingHorizontal: 0,
    width: '100%',
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    position: 'relative',
    gap: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    ...(Platform.OS === 'web' ? {
      transition: 'all 0.15s ease-out',
      cursor: 'pointer',
    } : {}),
  } as any,
  navItemActive: {
    borderColor: '#2C2C2E',
    backgroundColor: '#1a2a3a',
  },
  navItemHover: {
    backgroundColor: '#1C1C1E',
    borderColor: '#2C2C2E',
  },
  navItemPressed: {
    backgroundColor: '#0a0a0c',
  },
  navItemCollapsed: {
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 0,
    width: 48,
    height: 48,
    borderWidth: 0,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    borderRadius: 10,
    gap: 0,
  },
  navItemCompact: {
    paddingVertical: 3,
  },
  navItemCollapsedCompact: {
    height: 38,
  },
  navItemCollapsedActive: {
    borderWidth: 0,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  navItemCollapsedHover: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 0,
    borderColor: 'transparent',
  },
  collapsedIconContainer: {
    width: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainerActive: {
    backgroundColor: 'transparent',
  },
  iconStyle: {
    width: 20,
    height: 20,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 1,
  } as any,
  navLabel: {
    ...Typography.bodyMedium,
    color: Colors.text.secondary,
    flex: 1,
    fontSize: 14,
  },
  navLabelActive: {
    color: Colors.accent.cyan,
    fontWeight: '600',
  },
  navLabelMuted: {
    ...Typography.caption,
    color: Colors.text.tertiary,
    flex: 1,
    fontSize: 13,
  },
  activeIndicator: {
    position: 'absolute',
    left: 0,
    top: '50%',
    marginTop: -10,
    width: 3,
    height: 20,
    backgroundColor: Colors.accent.cyan,
    borderRadius: 2,
  },
  footer: {
    paddingHorizontal: 8,
    gap: 2,
  },
  footerCollapsed: {
    alignItems: 'center',
    paddingHorizontal: 0,
  },
  footerDivider: {
    height: 1,
    backgroundColor: Colors.border.subtle,
    marginHorizontal: 8,
    marginBottom: 2,
  },
  footerDividerCollapsed: {
    marginHorizontal: 12,
    marginBottom: 2,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 10,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? {
      transition: 'all 0.15s ease-out',
      cursor: 'pointer',
    } : {}),
  } as any,
  footerItemCollapsed: {
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 0,
    width: 48,
    height: 48,
    borderRadius: 10,
    gap: 0,
  },
  footerItemHover: {
    backgroundColor: '#1C1C1E',
  },
  footerIconContainer: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subNavList: {
    paddingLeft: 42,
    paddingTop: 2,
    paddingBottom: 4,
    gap: 2,
  },
  subNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    gap: 8,
    ...(Platform.OS === 'web' ? {
      transition: 'all 0.15s ease-out',
      cursor: 'pointer',
    } : {}),
  } as any,
  subNavItemActive: {
    backgroundColor: '#1a2a3a',
  },
  subNavItemHover: {
    backgroundColor: '#1C1C1E',
  },
  subNavDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.text.tertiary,
  },
  subNavLabel: {
    fontSize: 13,
    color: Colors.text.tertiary,
  },
  subNavLabelActive: {
    color: Colors.accent.cyan,
    fontWeight: '500',
  },
  flyout: {
    position: 'absolute',
    left: SIDEBAR_COLLAPSED - 4,
    top: 0,
    minWidth: 200,
    backgroundColor: '#141416',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 6,
    paddingHorizontal: 6,
    zIndex: 1000,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 12px 28px rgba(0,0,0,0.55), 0 2px 6px rgba(0,0,0,0.4)',
    } : {}),
  } as any,
  flyoutHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 6,
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}),
  } as any,
  flyoutHeaderText: {
    fontSize: 13,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  flyoutDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginVertical: 4,
    marginHorizontal: 4,
  },
  flyoutItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 6,
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}),
  } as any,
  flyoutItemHover: {
    backgroundColor: '#1C1C1E',
  },
  flyoutItemActive: {
    backgroundColor: '#1a2a3a',
  },
  flyoutItemText: {
    fontSize: 13,
    color: Colors.text.secondary,
  },
  flyoutItemTextActive: {
    color: Colors.accent.cyan,
    fontWeight: '500',
  },
});

export function DesktopSidebar(props: any) {
  return (
    <PageErrorBoundary pageName="desktop-sidebar">
      <DesktopSidebarInner {...props} />
    </PageErrorBoundary>
  );
}
