import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, TouchableOpacity } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/tokens';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Card } from './ui/Card';
import { segmentedToggleStyles } from './ui/segmentedToggleStyles';
import { CashPosition, PipelineStage, BusinessScore, FounderHubData } from '@/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { PageErrorBoundary } from '@/components/PageErrorBoundary';

interface OpsSnapshotTabsProps {
  cashData: CashPosition;
  pipelineStages: PipelineStage[];
  businessScore: BusinessScore;
  founderHubData?: FounderHubData;
}

function OpsSnapshotTabsInner({ cashData }: OpsSnapshotTabsProps) {
  const [activeTab, setActiveTab] = useState<'cash' | 'hub'>('cash');

  return (
    <Card variant="elevated" style={styles.container}>
      <View style={[segmentedToggleStyles.track, styles.tabHeader]} accessibilityRole="tablist">
        {([
          { id: 'cash', label: 'Finance Hub', icon: 'wallet-outline' },
          { id: 'hub', label: 'Service Hub', icon: 'construct-outline' },
        ] as const).map(({ id, label, icon }) => {
          const selected = activeTab === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              aria-selected={selected}
              onPress={() => setActiveTab(id)}
              style={[segmentedToggleStyles.option, styles.tab, selected && segmentedToggleStyles.selectedOption]}
            >
              <Ionicons name={icon} size={14} color={selected ? Colors.accent.cyan : Colors.text.tertiary} />
              <Text style={[segmentedToggleStyles.label, styles.tabText, selected && segmentedToggleStyles.selectedLabel]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {activeTab === 'cash' ? <CashContent data={cashData} /> : <ServiceHubContent />}
    </Card>
  );
}

const sampleCash: CashPosition = {
  availableCash: 84750,
  expectedInflows7d: 22900,
  upcomingOutflows7d: 31400,
  accountsConnected: 0,
};

const formatSnapshotAmount = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function CashContent({ data }: { data: CashPosition }) {
  const { workspacePreview } = useLocalSearchParams<{ workspacePreview?: string }>();
  const showSample = workspacePreview === '1' || data.accountsConnected === 0;
  const cash = showSample ? sampleCash : data;
  const forecast = cash.availableCash + cash.expectedInflows7d - cash.upcomingOutflows7d;
  return <SnapshotPreview
    label="Cash today" icon="wallet-outline" value={formatSnapshotAmount.format(cash.availableCash)}
    summary={`7-day forecast: ${formatSnapshotAmount.format(forecast)}`} rowsTitle="Next 7 days"
    rows={[
      { label: 'Money in', value: formatSnapshotAmount.format(cash.expectedInflows7d), icon: 'arrow-down-outline' },
      { label: 'Money out', value: formatSnapshotAmount.format(cash.upcomingOutflows7d), icon: 'arrow-up-outline' },
    ]}
    sample={showSample} reviewCount={showSample ? 2 : undefined}
    href="/finance-hub" linkLabel="Open Finance Overview"
  />;
}

export function ServiceHubContent() {
  return <SnapshotPreview
    label="Jobs today" icon="briefcase-outline" value="4" summary="2 in progress"
    rowsTitle="Work pipeline" rows={[
      { label: 'Jobs in the next 7 days', value: '18', icon: 'calendar-outline' },
      { label: 'Estimates awaiting approval', value: '3', icon: 'document-text-outline' },
    ]}
    sample reviewCount={2}
    href="/service-hub" linkLabel="Enter Service Hub" linkTestId="enter-service-hub-button"
  />;
}

interface SnapshotPreviewProps {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  value: string;
  summary: string;
  rowsTitle: string;
  rows: { label: string; value: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[];
  sample: boolean;
  reviewCount?: number;
  href: '/finance-hub' | '/service-hub';
  linkLabel: string;
  linkTestId?: string;
}

function SnapshotPreview({ label, icon, value, summary, rowsTitle, rows, sample, reviewCount, href, linkLabel, linkTestId }: SnapshotPreviewProps) {
  const router = useRouter();

  return (
    <View style={styles.snapshotSurface}>
      <LinearGradient pointerEvents="none" colors={['rgba(59, 130, 246, 0.11)', 'rgba(59, 130, 246, 0)']} style={styles.snapshotWash} />
      <View style={styles.snapshotContent}>
        <View style={styles.snapshotHero}>
          <View style={styles.snapshotHeroHeader}>
            <View style={styles.snapshotLabelGroup}>
              <Ionicons name={icon} size={15} color={Colors.accent.cyan} />
              <Text style={styles.snapshotLabel}>{label}</Text>
            </View>
            {sample && <Text style={styles.snapshotSamplePill}>Sample figures</Text>}
          </View>
          <Text style={styles.snapshotValue}>{value}</Text>
          <Text style={styles.snapshotSummary}>{summary}</Text>
        </View>
        <View style={styles.snapshotRows}>
          <Text style={styles.snapshotRowsTitle}>{rowsTitle}</Text>
          {rows.map(row => (
            <View style={styles.snapshotRow} key={row.label}>
              <View style={styles.snapshotRowIcon}>
                <Ionicons name={row.icon} size={14} color={Colors.accent.cyan} />
              </View>
              <Text style={styles.snapshotRowLabel}>{row.label}</Text>
              <Text style={styles.snapshotRowValue}>{row.value}</Text>
            </View>
          ))}
        </View>
        {reviewCount !== undefined && (
          <View style={styles.snapshotRow}>
            <View style={styles.snapshotRowIcon}>
              <Ionicons name="alert-circle-outline" size={15} color={Colors.accent.cyan} />
            </View>
            <Text style={styles.snapshotRowLabel}>{reviewCount} items to review</Text>
          </View>
        )}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={linkLabel} testID={linkTestId} style={styles.snapshotLink}
          onPress={() => router.push(href)} activeOpacity={0.8}>
          <Text style={styles.snapshotLinkText}>{linkLabel}</Text>
          <View style={styles.snapshotLinkIcon}>
            <Ionicons name="arrow-forward" size={14} color={Colors.accent.cyan} />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Legacy: kept for direct /founder-hub URL access. No longer rendered from homepage.
function FounderHubContent({ data }: { data: FounderHubData }) {
  const router = useRouter();

  return (
    <View style={styles.hubContainer}>
      <View style={[styles.premiumCardWrapper, { borderColor: 'rgba(59, 130, 246, 0.25)' }]}>
        <LinearGradient
          colors={['#0c2d4d', '#0a1f35', '#061525', '#0a1f35', '#0c2d4d']}
          locations={[0, 0.2, 0.5, 0.8, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.cashHero}
        >
          <View style={[styles.heroGlowPrimary, { backgroundColor: 'rgba(59, 130, 246, 0.12)' }]} />
          <View style={[styles.heroGlowSecondary, { backgroundColor: 'rgba(59, 130, 246, 0.08)' }]} />
          <View style={[styles.heroGlowAccent, { backgroundColor: 'rgba(59, 130, 246, 0.05)' }]} />

          <View style={styles.cashHeroHeader}>
            <View style={[styles.walletIconOuter, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}>
              <View style={[styles.walletIconGlow, { borderColor: 'rgba(59, 130, 246, 0.3)' }]} />
              <View style={[styles.walletIconInner, { backgroundColor: 'rgba(59, 130, 246, 0.25)' }]}>
                <Ionicons name="sunny" size={16} color="#3B82F6" />
              </View>
            </View>
            <View style={[styles.trendBadge, { backgroundColor: 'rgba(59, 130, 246, 0.15)', borderColor: 'rgba(59, 130, 246, 0.3)' }]}>
              <Text style={[styles.trendText, { color: '#3B82F6' }]}>
                Today's Brief
              </Text>
            </View>
          </View>

          <Text style={styles.hubHeadline}>Your business at a glance</Text>
          <Text style={styles.hubSubtitle}>AI-powered insights, strategy tools, and growth resources.</Text>
          
          <View style={styles.hubPillarsRow}>
            <View style={[styles.hubPillarChip, { backgroundColor: 'rgba(59, 130, 246, 0.1)', borderColor: 'rgba(59, 130, 246, 0.2)' }]}>
              <Ionicons name="sunny" size={12} color="#3B82F6" />
              <Text style={[styles.hubPillarLabel, { color: '#3B82F6' }]}>Daily Brief</Text>
            </View>
            <View style={[styles.hubPillarChip, { backgroundColor: 'rgba(167, 139, 250, 0.1)', borderColor: 'rgba(167, 139, 250, 0.2)' }]}>
              <Ionicons name="bulb" size={12} color="#a78bfa" />
              <Text style={[styles.hubPillarLabel, { color: '#a78bfa' }]}>Studio</Text>
            </View>
            <View style={[styles.hubPillarChip, { backgroundColor: 'rgba(52, 211, 153, 0.1)', borderColor: 'rgba(52, 211, 153, 0.2)' }]}>
              <Ionicons name="people" size={12} color="#34d399" />
              <Text style={[styles.hubPillarLabel, { color: '#34d399' }]}>Masterminds</Text>
            </View>
          </View>
        </LinearGradient>
      </View>

      <TouchableOpacity 
        style={styles.dashboardButton}
        onPress={() => router.push('/founder-hub' as any)}
        activeOpacity={0.8}
      >
        <View style={styles.dashboardButtonInner}>
          <Text style={styles.dashboardButtonText}>Enter Founder Hub</Text>
          <View style={styles.dashboardButtonIcon}>
            <Ionicons name="arrow-forward" size={14} color="rgba(255,255,255,0.7)" />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 0,
    overflow: 'hidden',
    flex: 1,
    minHeight: 0,
  },
  tabHeader: {
    alignSelf: 'stretch',
    gap: 0,
    padding: 2,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 4,
  },
  tabText: {
    fontSize: 12,
  },
  content: {
    padding: Spacing.lg,
  },
  snapshotSurface: {
    flex: 1,
    position: 'relative',
    backgroundColor: Colors.background.secondary,
  },
  snapshotWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 116,
  },
  snapshotContent: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 10,
    padding: 14,
  },
  snapshotHero: {
    gap: 4,
  },
  snapshotHeroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 5,
  },
  snapshotLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  snapshotLabel: {
    color: Colors.text.secondary,
    fontSize: 12,
    fontWeight: '500',
  },
  snapshotSamplePill: {
    color: Colors.text.secondary,
    backgroundColor: Colors.surface.cardHover,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    fontSize: 11,
  },
  snapshotValue: {
    color: Colors.text.primary,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  snapshotSummary: {
    color: Colors.text.secondary,
    fontSize: 12,
    lineHeight: 17,
  },
  snapshotRows: {
    paddingTop: 5,
  },
  snapshotRowsTitle: {
    color: Colors.text.tertiary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  snapshotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 36,
    borderTopWidth: 1,
    borderTopColor: Colors.border.subtle,
  },
  snapshotRowIcon: {
    width: 25,
    height: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: Colors.accent.cyanLight,
  },
  snapshotRowLabel: {
    flex: 1,
    color: Colors.text.secondary,
    fontSize: 13,
    fontWeight: '500',
  },
  snapshotRowValue: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  snapshotLink: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accent.blueSurface,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.accent.blueSurface,
  },
  snapshotLinkText: {
    color: Colors.text.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  snapshotLinkIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.accent.cyanLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  premiumCardWrapper: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: 'rgba(79, 172, 254, 0.2)',
    overflow: 'hidden',
    marginBottom: Spacing.md,
    flex: 1,
  },
  cashHero: {
    borderRadius: BorderRadius.lg - 1,
    padding: Spacing.xl,
    overflow: 'hidden',
    flex: 1,
    position: 'relative',
  },
  heroGlowPrimary: {
    position: 'absolute',
    top: -60,
    right: -60,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(79, 172, 254, 0.12)',
  },
  heroGlowSecondary: {
    position: 'absolute',
    bottom: -40,
    left: -40,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(0, 242, 254, 0.08)',
  },
  heroGlowAccent: {
    position: 'absolute',
    top: '40%',
    left: '30%',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(52, 199, 89, 0.05)',
  },
  heroMesh: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.03,
    backgroundColor: 'transparent',
  },
  cashHeroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  walletIconOuter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accent.cyanLight,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  walletIconGlow: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(79, 172, 254, 0.3)',
  },
  walletIconInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.accent.cyanLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  trendBadgePositive: {
    backgroundColor: 'rgba(52, 199, 89, 0.12)',
    borderColor: 'rgba(52, 199, 89, 0.25)',
  },
  trendBadgeNegative: {
    backgroundColor: 'rgba(255, 59, 48, 0.12)',
    borderColor: 'rgba(255, 59, 48, 0.25)',
  },
  trendText: {
    fontSize: Typography.small.fontSize,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  cashAmountLabel: {
    fontSize: Typography.small.fontSize,
    fontWeight: '500',
    color: '#A1A1AA',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  hubHeadline: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 6,
    lineHeight: 22,
  },
  hubSubtitle: {
    fontSize: 12,
    color: '#A1A1AA',
    marginBottom: 16,
    lineHeight: 17,
  },
  hubPillarsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  hubPillarChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  hubPillarLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  hubPillarCount: {
    fontSize: 10,
    color: '#A1A1AA',
  },
  cashAmount: {
    fontSize: 42,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: -1,
    marginBottom: Spacing.lg,
  },
  projectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  projectedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accent.cyan,
  },
  projectedLabel: {
    fontSize: Typography.small.fontSize,
    color: '#A1A1AA',
    fontWeight: '500',
  },
  projectedAmount: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
    color: Colors.accent.cyan,
    marginLeft: 'auto',
  },
  flowSection: {
    flexDirection: 'row',
    backgroundColor: '#1C1C1E',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  flowCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flowIconWrapper: {
    
  },
  flowContent: {
    flex: 1,
  },
  flowIconBg: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inflowBg: {
    backgroundColor: 'rgba(52, 199, 89, 0.12)',
  },
  outflowBg: {
    backgroundColor: 'rgba(255, 59, 48, 0.12)',
  },
  flowTitle: {
    fontSize: Typography.micro.fontSize,
    color: '#A1A1AA',
    fontWeight: '500',
    marginBottom: 2,
  },
  flowAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#34c759',
    flexShrink: 0,
  },
  flowAmountOut: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ff3b30',
    flexShrink: 0,
  },
  flowDivider: {
    width: 1,
    backgroundColor: '#2C2C2E',
    marginHorizontal: Spacing.md,
  },
  dashboardButton: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    backgroundColor: 'rgba(79, 172, 254, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(79, 172, 254, 0.25)',
  },
  dashboardButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  dashboardButtonText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 0.2,
  },
  dashboardButtonIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(79, 172, 254, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipelineContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  stageItem: {
    width: '30%',
    marginBottom: Spacing.md,
    position: 'relative',
  },
  stageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  stageName: {
    fontSize: Typography.small.fontSize,
    color: Colors.text.secondary,
  },
  stageCount: {
    fontSize: Typography.small.fontSize,
    color: Colors.text.muted,
  },
  progressBar: {
    height: 4,
    backgroundColor: Colors.background.tertiary,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent.cyan,
    borderRadius: 2,
  },
  progressComplete: {
    backgroundColor: Colors.semantic.success,
  },
  connector: {
    position: 'absolute',
    right: -12,
    top: 8,
  },
  hubContainer: {
    padding: Spacing.md,
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
  },
  hubCardWrapper: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.2)',
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  hubHero: {
    borderRadius: BorderRadius.lg - 1,
    padding: Spacing.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  hubGlowPrimary: {
    position: 'absolute',
    top: -60,
    right: -60,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(167, 139, 250, 0.12)',
  },
  hubGlowSecondary: {
    position: 'absolute',
    bottom: -40,
    left: -40,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(79, 172, 254, 0.08)',
  },
  hubGlowAccent: {
    position: 'absolute',
    top: '40%',
    left: '30%',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
  },
  hubHeroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  hubLogoWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(167, 139, 250, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  hubLogoGlow: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.3)',
  },
  hubLogoInner: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(167, 139, 250, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubPriorityBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(167, 139, 250, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.25)',
  },
  hubPriorityText: {
    fontSize: Typography.small.fontSize,
    fontWeight: '600',
    color: '#a78bfa',
    letterSpacing: 0.2,
  },
  hubLabel: {
    fontSize: Typography.small.fontSize,
    fontWeight: '500',
    color: '#A1A1AA',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  focusBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  focusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: '#1C1C1E',
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  focusBadgeIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusBadgeName: {
    fontSize: Typography.small.fontSize,
    fontWeight: '500',
    color: Colors.text.secondary,
  },
  focusBadgeNumber: {
    fontSize: Typography.small.fontSize,
    fontWeight: '700',
  },
  focusBadgeBright: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: '#242426',
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: '#3C3C3E',
  },
  focusBadgeIconBright: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusBadgeNameBright: {
    fontSize: Typography.small.fontSize,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  focusBadgeNumberBright: {
    fontSize: Typography.small.fontSize,
    fontWeight: '700',
  },
  hubDivider: {
    height: 1,
    backgroundColor: '#2C2C2E',
    marginVertical: Spacing.md,
  },
  hubPreparedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  hubPreparedIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(167, 139, 250, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubPreparedText: {
    fontSize: Typography.small.fontSize,
    color: '#D4D4D8',
    fontWeight: '500',
  },
  hubButton: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    backgroundColor: 'rgba(167, 139, 250, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.25)',
  },
  hubButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  hubButtonText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 0.2,
  },
  hubButtonIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(167, 139, 250, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

});

export function OpsSnapshotTabs(props: any) {
  return (
    <PageErrorBoundary pageName="ops-snapshot-tabs">
      <OpsSnapshotTabsInner {...props} />
    </PageErrorBoundary>
  );
}
