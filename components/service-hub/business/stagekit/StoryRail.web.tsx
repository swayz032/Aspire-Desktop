/**
 * Stage kit — the chapter rail every guided story shows at the top (Money's ChapterRail, generalised): one button per
 * chapter, dots when a chapter has several steps. Uses the shared `.mny-rail*` styles (money/parts.web.tsx).
 */
import React from 'react';

export type RailBeat = { chapter: string; label?: string };

export function StoryRail({ beats, beatIndex, chapterLabel, onJump, ariaLabel }: {
  beats: readonly RailBeat[]; beatIndex: number; chapterLabel: (chapter: string) => string; onJump: (i: number) => void; ariaLabel: string;
}) {
  const chapters: { chapter: string; first: number; steps: number[] }[] = [];
  beats.forEach((b, i) => {
    const last = chapters[chapters.length - 1];
    if (last && last.chapter === b.chapter) last.steps.push(i);
    else chapters.push({ chapter: b.chapter, first: i, steps: [i] });
  });
  const current = beats[beatIndex]?.chapter;
  return (
    <nav className="mny-rail" aria-label={ariaLabel}>
      {chapters.map((c) => (
        <div key={`${c.chapter}${c.first}`} className="mny-rail-ch" data-on={c.chapter === current}>
          <button type="button" className="mny-rail-btn" aria-current={c.chapter === current ? 'step' : undefined} onClick={() => onJump(c.first)}>
            {chapterLabel(c.chapter)}
          </button>
          {c.steps.length > 1 && (
            <span className="mny-rail-steps">
              {c.steps.map((s) => (
                <button key={s} type="button" className="mny-rail-dot" data-on={s === beatIndex} aria-label={beats[s].label ?? `Step ${s + 1}`} onClick={() => onJump(s)} />
              ))}
            </span>
          )}
        </div>
      ))}
    </nav>
  );
}
