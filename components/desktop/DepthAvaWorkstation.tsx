import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { AvaOrbVideo } from '@/components/AvaOrbVideo';
import { Colors } from '@/constants/tokens';
import { AvaDeskPanel, type AvaDepthSession } from './AvaDeskPanel';
import { AspireGlassLayer } from './AspireDepthGlass';

function WorkstationContent({ session }: { session: AvaDepthSession }) {
  const { width, height } = useWindowDimensions();
  const narrow = width < 640;
  const cardWidth = narrow ? width - 72 : Math.min(1120, width * 0.69);
  const cardHeight = Math.min(narrow ? height * 0.50 : cardWidth / 1.65, height - 170);

  return (
    <View pointerEvents="box-none" style={styles.stage}>
      <View style={[styles.card, { width: cardWidth, height: cardHeight }]} testID="depth-ava-workstation">
        <AspireGlassLayer radius={24} workstation />
        <View style={styles.content}>
          <View style={styles.presence}>
            <AvaOrbVideo state={session.voiceActive ? 'listening' : 'idle'} size={Math.min(216, cardHeight * 0.46)} />
          </View>
          <View style={styles.controls}>
            <Pressable accessibilityRole="button" disabled={session.voiceStarting} onPress={session.onTalk} style={styles.control}>
              <AspireGlassLayer />
              <Ionicons name="mic-outline" size={15} color={Colors.text.primary} />
              <Text style={styles.controlText}>{session.voiceActive ? 'End Voice' : 'Voice with Ava'}</Text>
            </Pressable>
            {session.feedback ? <Text accessibilityLiveRegion="polite" style={styles.feedback}>{session.feedback}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityHint="Video with Ava is available in the web app." disabled style={[styles.control, styles.disabled]}>
              <AspireGlassLayer />
              <Ionicons name="videocam-outline" size={15} color={Colors.text.primary} />
              <Text style={styles.controlText}>Video with Ava</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function DepthAvaWorkstation() {
  const focused = useIsFocused();
  return focused ? <AvaDeskPanel renderDepth={session => <WorkstationContent session={session} />} /> : null;
}

const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  card: {
    borderRadius: 24,
    backgroundColor: '#1b1e2660',
    shadowColor: '#08090d',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.55,
    shadowRadius: 25,
    elevation: 14,
  },
  content: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  presence: { transform: [{ translateY: -30 }] },
  controls: { position: 'absolute', left: 8, right: 8, bottom: 28, flexDirection: 'row', justifyContent: 'center', gap: 10 },
  control: { minHeight: 44, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5 },
  controlText: { color: Colors.text.primary, fontSize: 12, fontWeight: '600' },
  feedback: { position: 'absolute', bottom: '100%', left: 0, right: 0, marginBottom: 7, color: Colors.text.secondary, fontSize: 12, textAlign: 'center' },
  disabled: { opacity: 0.55 },
});
