import React from "react";
import { View, Text, Pressable, Image, StyleSheet } from "react-native";
import {
  FINANCE_STAGES,
  FINANCE_STORIES,
  getStoryFacts,
} from "./financeStoryData";
import type { FinanceStoryExperienceProps } from "./types";

/** Native fallback; Expo resolves the full photographic desktop implementation from .web.tsx. */
export default function FinanceStoryExperience(
  props: FinanceStoryExperienceProps,
) {
  const stage = FINANCE_STAGES.find((s) => s.id === props.stage)!;
  const story = FINANCE_STORIES.find((s) => s.id === props.story);
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{stage.question}</Text>
      <Text style={styles.copy}>{stage.description}</Text>
      <View style={styles.row}>
        {FINANCE_STAGES.map((s) => (
          <Pressable
            key={s.id}
            accessibilityRole="button"
            accessibilityState={{ selected: s.id === stage.id }}
            onPress={() => {
              props.onStageChange(s.id);
              props.onStoryChange(null);
            }}
            style={[
              styles.button,
              s.id === stage.id && { borderColor: s.color },
            ]}
          >
            <Text style={styles.copy}>{s.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.title}>Finn</Text>
      <Text style={styles.copy}>Finance Assistant</Text>
      <View style={styles.row}>
        <Pressable style={styles.button} onPress={props.onVoice}>
          <Text style={styles.copy}>Voice with Finn</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={props.onVideo}>
          <Text style={styles.copy}>Video with Finn</Text>
        </Pressable>
      </View>
      {props.error && <Text style={styles.copy}>{props.error}</Text>}
      {story ? (
        <View>
          <Pressable
            style={styles.button}
            onPress={() => props.onStoryChange(null)}
          >
            <Text style={styles.copy}>Back to stories</Text>
          </Pressable>
          <Text style={styles.title}>{story.title}</Text>
          {getStoryFacts(story.id, props.snapshot).notes.map((n) => (
            <Text key={n} style={styles.copy}>
              {n}
            </Text>
          ))}
          <Text style={styles.copy}>
            Choose an option to review in its workspace or prepare a request
            with Finn. This does not authorize financial execution.
          </Text>
          {story.actions.map((a) => (
            <Pressable
              key={a.label}
              style={styles.button}
              onPress={() =>
                a.finnPrompt
                  ? props.onChat(a.finnPrompt)
                  : props.onNavigate(a.route)
              }
            >
              <Text style={styles.copy}>{a.label}</Text>
              <Text style={styles.copy}>{a.description}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        FINANCE_STORIES.filter((s) => s.stage === stage.id).map((s) => (
          <Pressable
            key={s.id}
            style={styles.button}
            onPress={() => props.onStoryChange(s.id)}
          >
            <Image
              source={{ uri: `/finance-story/${s.image}-640.webp` }}
              style={styles.photo}
            />
            <Text style={styles.title}>{s.title}</Text>
            <Text style={styles.copy}>{s.description}</Text>
          </Pressable>
        ))
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { gap: 18 },
  title: { color: "#fff", fontSize: 28, fontFamily: "Georgia" },
  copy: { color: "#e7e7ec", fontSize: 17, lineHeight: 25 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  button: {
    padding: 16,
    borderWidth: 1,
    borderColor: "#48494f",
    borderRadius: 16,
    gap: 10,
    minHeight: 48,
  },
  photo: { width: "100%", height: 180, borderRadius: 12 },
});
