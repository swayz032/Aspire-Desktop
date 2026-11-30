import type { CSSProperties } from 'react';

export const topNavPillContainer: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  maxWidth: '100%',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#1C1C1E',
  borderRadius: 26,
  padding: '3px 4px',
  border: '1px solid rgba(255,255,255,0.04)',
  gap: 1,
  position: 'relative',
};

export function topNavPillItem(active: boolean): CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 3,
    padding: '6px 14px',
    borderRadius: 22,
    border: 'none',
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: active ? 600 : 400,
    color: active ? '#0A0A0F' : '#D1D1D6',
    background: active ? 'linear-gradient(135deg, #ffffff 0%, #e8e8e8 100%)' : 'transparent',
    transition: 'all 0.2s ease',
    whiteSpace: 'nowrap',
    letterSpacing: '-0.1px',
    boxShadow: active ? '0 1px 4px rgba(0,0,0,0.2)' : 'none',
  };
}
