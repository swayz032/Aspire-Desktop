import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, usePathname, useLocalSearchParams, type Href } from 'expo-router';
import { PageErrorBoundary } from '@/components/PageErrorBoundary';
import { topNavPillContainer, topNavPillItem } from '../ui/topNavPillStyles';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

type SubItem = {
  id: string;
  label: string;
  icon: IoniconsName;
  route: Href;
};

type NavPill = {
  id: string;
  label: string;
  route: Href;
  isExternal?: boolean;
  subItems?: SubItem[];
};

const navPills: NavPill[] = [
  { id: 'home', label: 'Home', route: '/(tabs)', isExternal: true },
  { id: 'overview', label: 'Overview', route: '/finance-hub' },
  { id: 'cash', label: 'Cash', route: '/finance-hub/cash' },
  {
    id: 'books', label: 'Books', route: '/finance-hub/books',
    subItems: [
      { id: 'books-overview', label: 'Overview', icon: 'grid-outline', route: '/finance-hub/books' },
      { id: 'books-records', label: 'Reports & Ledger', icon: 'document-text-outline', route: { pathname: '/finance-hub/books', params: { view: 'records' } } },
    ],
  },
  {
    id: 'payroll',
    label: 'Payroll',
    route: '/finance-hub/payroll',
    subItems: [
      { id: 'payroll-run', label: 'Run Payroll', icon: 'play-circle-outline', route: '/finance-hub/payroll' },
      { id: 'payroll-people', label: 'People', icon: 'people-outline', route: '/finance-hub/payroll/people' },
      { id: 'payroll-contractors', label: 'Contractors', icon: 'briefcase-outline', route: '/finance-hub/payroll/contractors' },
      { id: 'payroll-timeoff', label: 'Time Off', icon: 'calendar-outline', route: '/finance-hub/payroll/time-off' },
      { id: 'payroll-tax', label: 'Tax & Compliance', icon: 'shield-checkmark-outline', route: '/finance-hub/payroll/tax-compliance' },
      { id: 'payroll-history', label: 'Pay History', icon: 'time-outline', route: '/finance-hub/payroll/pay-history' },
      { id: 'payroll-settings', label: 'Settings', icon: 'settings-outline', route: '/finance-hub/payroll/settings' },
    ],
  },
  {
    id: 'invoices',
    label: 'Invoices',
    route: '/finance-hub/invoices',
    subItems: [
      { id: 'invoices-list', label: 'All Invoices', icon: 'document-text-outline', route: '/finance-hub/invoices' },
      { id: 'invoices-quotes', label: 'Quotes', icon: 'pricetag-outline', route: '/finance-hub/quotes' },
      { id: 'invoices-clients', label: 'Clients', icon: 'people-outline', route: '/finance-hub/clients' },
    ],
  },
  {
    id: 'documents',
    label: 'Documents',
    route: '/finance-hub/documents',
    subItems: [
      { id: 'docs-all', label: 'All Documents', icon: 'documents-outline', route: '/finance-hub/documents' },
      { id: 'docs-templates', label: 'Templates', icon: 'copy-outline', route: '/finance-hub/documents/templates' },
      { id: 'docs-pending', label: 'Awaiting Signature', icon: 'create-outline', route: '/finance-hub/documents/pending' },
    ],
  },
  { id: 'connections', label: 'Connections', route: '/finance-hub/connections' },
  { id: 'receipts', label: 'Memory', route: '/finance-hub/receipts' },
];

interface FinanceTopNavProps {
  isTablet?: boolean;
}

function FinanceTopNavInner({ isTablet }: FinanceTopNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || !openDropdown) return;
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target && !target.closest('[data-finance-dropdown]')) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClick);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const trigger = document.querySelector<HTMLButtonElement>(`[aria-controls="finance-${openDropdown}-dropdown"]`);
      setOpenDropdown(null);
      trigger?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [openDropdown]);

  const isActive = (pill: NavPill) => {
    if (pill.isExternal) return false;
    if (pill.route === '/finance-hub') {
      return pathname === '/finance-hub' || pathname === '/finance-hub/';
    }
    if (pill.id === 'payroll') return pathname.startsWith('/finance-hub/payroll');
    if (pill.id === 'invoices') {
      return pathname === '/finance-hub/invoices' || pathname.startsWith('/finance-hub/quotes') || pathname.startsWith('/finance-hub/clients');
    }
    if (pill.id === 'documents') return pathname.startsWith('/finance-hub/documents');
    return typeof pill.route === 'string' && pathname.startsWith(pill.route);
  };

  const isSubActive = (sub: SubItem) => {
    if (sub.id === 'books-overview') return pathname === '/finance-hub/books' && view !== 'records';
    if (sub.id === 'books-records') return pathname === '/finance-hub/books' && view === 'records';
    if (sub.route === '/finance-hub/payroll') return pathname === '/finance-hub/payroll' || pathname === '/finance-hub/payroll/';
    if (sub.route === '/finance-hub/invoices') return pathname === '/finance-hub/invoices' || pathname === '/finance-hub/invoices/';
    if (sub.route === '/finance-hub/documents') return pathname === '/finance-hub/documents' || pathname === '/finance-hub/documents/';
    return pathname === sub.route || pathname === sub.route + '/';
  };

  const handlePillPress = (pill: NavPill) => {
    if (pill.id !== 'books' && pill.subItems && pill.subItems.length > 0) {
      setOpenDropdown(prev => prev === pill.id ? null : pill.id);
    } else {
      setOpenDropdown(null);
      if (pill.id === 'books' && pathname === pill.route) {
        if (view === 'records') router.replace(pill.route);
        return;
      }
      router.push(pill.route);
    }
  };

  const handleSubPress = (sub: SubItem) => {
    setOpenDropdown(null);
    if (pathname === '/finance-hub/books' && sub.id.startsWith('books-')) {
      if (!isSubActive(sub)) router.replace(sub.route);
      return;
    }
    router.push(sub.route);
  };

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.container}>
        <Text style={styles.brandText}>Finance Hub</Text>
      </View>
    );
  }

  return (
    <div className="finance-top-navigation" style={{
      width: '100%',
      minHeight: 52,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      paddingLeft: 12,
      paddingRight: 12,
      backgroundColor: 'transparent',
      position: 'relative' as const,
      zIndex: 100,
      flexShrink: 0,
    }}>
      <style>{`.finance-top-navigation button:focus-visible{outline:2px solid #fff!important;outline-offset:2px}.finance-top-navigation{padding-top:4px;padding-bottom:4px}@media(max-width:600px){.finance-top-navigation button{min-height:44px}}`}</style>
      <div style={topNavPillContainer} data-finance-dropdown="true">
        {navPills.map((pill) => {
          const active = isActive(pill);
          const hasDropdown = pill.subItems && pill.subItems.length > 0;
          const isDropdownOpen = openDropdown === pill.id;
          const books = pill.id === 'books';
          const chevron = <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true" style={{ marginLeft: 1, opacity: 0.75, transform: isDropdownOpen ? 'rotate(180deg)' : 'none' }}>
            <path d="M2.5 3.75L5 6.25L7.5 3.75" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>;

          return (
            <div key={pill.id} style={{ position: 'relative', display: books ? 'flex' : undefined }}>
              <button
                onClick={() => handlePillPress(pill)}
                aria-current={books && active && view !== 'records' ? 'page' : undefined}
                aria-expanded={hasDropdown && !books ? isDropdownOpen : undefined}
                aria-controls={hasDropdown && !books ? `finance-${pill.id}-dropdown` : undefined}
                style={{ ...topNavPillItem(active), outline: 'none', ...(books && { borderTopRightRadius: 0, borderBottomRightRadius: 0, paddingRight: 7 }) }}
                onMouseEnter={(e) => {
                  if (!active) {
                    (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.8)';
                    (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.06)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    (e.currentTarget as HTMLElement).style.color = '#D1D1D6';
                    (e.currentTarget as HTMLElement).style.background = 'transparent';
                  }
                }}
              >
                {pill.label}
                {hasDropdown && !books && chevron}
              </button>
              {books && <button
                type="button" aria-label="Books pages" aria-expanded={isDropdownOpen} aria-controls="finance-books-dropdown"
                onClick={() => setOpenDropdown(isDropdownOpen ? null : 'books')}
                style={{ ...topNavPillItem(active), borderTopLeftRadius: 0, borderBottomLeftRadius: 0, paddingLeft: 7, paddingRight: 11, minWidth: 30 }}
              >{chevron}</button>}

              {hasDropdown && isDropdownOpen && (
                <div id={`finance-${pill.id}-dropdown`} style={{
                  position: 'absolute' as const,
                  top: 'calc(100% + 8px)',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  minWidth: 200,
                  background: 'linear-gradient(180deg, #161620 0%, #111118 100%)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 12,
                  padding: '6px',
                  boxShadow: '0 12px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04)',
                  zIndex: 200,
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                }}>
                  {pill.subItems!.map((sub) => {
                    const subActive = isSubActive(sub);
                    return (
                      <button
                        key={sub.id}
                        aria-label={sub.label}
                        aria-current={subActive ? 'page' : undefined}
                        onClick={() => handleSubPress(sub)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          width: '100%',
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: 'none',
                          outline: 'none',
                          cursor: 'pointer',
                          background: subActive ? 'rgba(59,130,246,0.12)' : 'transparent',
                          transition: 'all 0.15s ease',
                          textAlign: 'left' as const,
                        }}
                        onMouseEnter={(e) => {
                          if (!subActive) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)';
                        }}
                        onMouseLeave={(e) => {
                          if (!subActive) (e.currentTarget as HTMLElement).style.background = 'transparent';
                        }}
                      >
                        <Ionicons name={sub.icon} size={15} color={subActive ? '#3B82F6' : 'rgba(255,255,255,0.4)'} />
                        <span style={{
                          fontSize: 13,
                          fontWeight: subActive ? 600 : 400,
                          color: subActive ? '#3B82F6' : 'rgba(255,255,255,0.7)',
                          letterSpacing: '-0.1px',
                        }}>{sub.label}</span>
                        {subActive && (
                          <div style={{
                            marginLeft: 'auto',
                            width: 4,
                            height: 4,
                            borderRadius: 2,
                            background: '#3B82F6',
                            boxShadow: '0 0 6px rgba(59,130,246,0.5)',
                          }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#1A1A24',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  brandText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ffffff',
  },
});

export function FinanceTopNav(props: any) {
  return (
    <PageErrorBoundary pageName="finance-top-nav">
      <FinanceTopNavInner {...props} />
    </PageErrorBoundary>
  );
}
