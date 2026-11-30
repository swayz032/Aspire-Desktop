import { StyleSheet } from 'react-native';
import { Colors } from '@/constants/tokens';

export const segmentedToggleStyles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: Colors.background.tertiary,
    borderRadius: 10,
    padding: 3,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  selectedOption: {
    backgroundColor: Colors.surface.cardHover,
  },
  label: {
    fontSize: 11,
    color: Colors.text.tertiary,
    fontWeight: '600',
  },
  selectedLabel: {
    color: Colors.text.primary,
  },
});
