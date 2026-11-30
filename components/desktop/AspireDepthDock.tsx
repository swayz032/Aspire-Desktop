import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Colors } from '@/constants/tokens';
import { NavIcon } from './DesktopSidebar';

export type DepthDockProps = {
  items: Array<{
    id: string;
    label: string;
    icon: React.ComponentProps<typeof NavIcon>['name'];
    onClick: () => void;
    expanded?: boolean;
  }>;
  activeId: string;
};

export default function AspireDepthDock({ items, activeId }: DepthDockProps) {
  return (
    <View style={styles.shelf} testID="aspire-depth-dock">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {items.map(item => <Pressable
          key={item.id}
          accessibilityLabel={item.label}
          accessibilityRole="button"
          accessibilityState={{ selected: item.id === activeId, expanded: item.expanded }}
          onPress={item.onClick}
          style={[styles.icon, (item.id === activeId || item.expanded) && styles.active]}
        >
          <NavIcon name={item.icon} size={21} color={item.id === activeId ? Colors.orb.idle.light : Colors.text.primary} />
        </Pressable>)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: { maxWidth: '100%', borderRadius: 18, backgroundColor: '#171a23ed', borderWidth: 1, borderColor: '#d5deed65' },
  row: { gap: 7, padding: 8 },
  icon: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: '#2c313b', borderRadius: 11 },
  active: { backgroundColor: Colors.accent.blueSurface },
});
