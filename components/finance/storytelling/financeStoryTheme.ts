import { FINANCE_STORIES, FINANCE_STAGES, type FinanceStoryId, type FinanceStageId } from "./financeStoryData";

// All child metrics inherit their parent chapter's exact primary color.
const companions: Record<FinanceStageId, [string, string, string]> = {
  money: ["#FFC447", "#D9860A", "#AE6508"],
  attention: ["#FF9B78", "#EA535D", "#CB344F"],
  future: ["#4DEAC3", "#00B89F", "#008D7C"],
};
export function financeStoryPalette(id: FinanceStoryId): string[] {
  const story = FINANCE_STORIES.find(story => story.id === id)!;
  const stage = FINANCE_STAGES.find(stage => stage.id === story.stage)!;
  return [stage.color, ...companions[stage.id]];
}

// Opaque shaded faces preserve 3D depth without washing color into the backdrop.
export function financeChartShade(hex: string, factor: number): string {
  return "#" + hex.slice(1).match(/.{2}/g)!.map(channel =>
    Math.min(255, Math.round(parseInt(channel, 16) * factor)).toString(16).padStart(2, "0")
  ).join("");
}
