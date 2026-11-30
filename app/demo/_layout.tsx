import { Stack } from 'expo-router';

// Preview screens supply their own navigation. Hide Expo's route-name header.
export default function DemoLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
