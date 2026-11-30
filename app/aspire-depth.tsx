import React, { useCallback, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthorityQueueDrawer } from '@/components/AuthorityQueueDrawer';
import AspireDepthDock, { type DepthDockProps } from '@/components/desktop/AspireDepthDock';
import { AspireDepthScene } from '@/components/desktop/AspireDepthGlass';
import { DesktopHeader, type DesktopHeaderPanel } from '@/components/desktop/DesktopHeader';
import DepthCockpit from '@/components/desktop/DepthCockpit';
import { navItems } from '@/components/desktop/DesktopSidebar';
import { useTenant } from '@/providers';

const officeDay = require('../assets/images/aspire-depth-office-day.webp');

export default function AspireDepth() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tenant } = useTenant();
  const showTeam = Boolean(tenant);
  const [activePanel, setActivePanel] = useState<DesktopHeaderPanel>('none');
  const toggleProfile = useCallback(() => {
    setActivePanel(current => current === 'profile' ? 'none' : 'profile');
  }, []);

  const items = useMemo<DepthDockProps['items']>(() => {
    const entries: DepthDockProps['items'] = navItems.filter(item => item.id !== 'team' || showTeam).map(item => ({
      id: item.id,
      label: item.label,
      icon: item.icon,
      onClick: () => {
        setActivePanel('none');
        if (item.id !== 'home') router.push(item.route as Href);
      },
    }));
    const financeIndex = entries.findIndex(item => item.id === 'finance');
    entries.splice(financeIndex + 1, 0, {
      id: 'profile',
      label: 'Profile Settings',
      icon: 'person-circle-outline',
      expanded: activePanel === 'profile',
      onClick: toggleProfile,
    });
    return entries;
  }, [activePanel, router, showTeam, toggleProfile]);

  useFocusEffect(useCallback(() => {
    setActivePanel('none');
    if (Platform.OS !== 'web') return;

    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const previousViewport = viewport?.content;
    const viewportStyle = document.createElement('style');
    viewportStyle.textContent = 'html, body { min-width: 0 !important; } html { zoom: 1 !important; }';
    document.head.append(viewportStyle);
    if (viewport) viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';

    return () => {
      viewportStyle.remove();
      if (viewport && previousViewport !== undefined) viewport.content = previousViewport;
    };
  }, []));

  return (
    <View style={styles.page} testID="aspire-depth-home">
      <AspireDepthScene photo={officeDay}>
        <DepthCockpit />
        <View pointerEvents="box-none" style={[styles.header, { top: insets.top }]}>
          <DesktopHeader
            homeIsland
            hideSearch
            depth
            dockPanels={{
              state: [activePanel, setActivePanel],
              bottom: insets.bottom + 100,
            }}
            renderWorkspace={notifications => <AuthorityQueueDrawer depth notifications={notifications} />}
          />
        </View>
        <View pointerEvents="box-none" style={[styles.dock, { bottom: insets.bottom + 13 }]}>
          <AspireDepthDock items={items} activeId="home" />
        </View>
      </AspireDepthScene>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#141414' },
  header: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 70 },
  dock: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 50 },
});
