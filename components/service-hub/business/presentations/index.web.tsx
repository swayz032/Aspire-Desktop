/**
 * Presentation map — the adapted 21st.dev / founder-supplied components that draw Tim's guided scenes
 * (Magic Canvas V1.2 waves 2–7). GUIDED ONLY: manual job tabs always use SceneComposer's built-in renderers.
 * `beat` is Tim's current beat (contract.ts); components without beats yet ignore it.
 */
import React from 'react';
import type { VisualBlock } from '@/lib/magicCanvas/composition';
import type { PresentationId } from './presentationRegistry';
import { ProductTimeline, productTimelineStyles, productTimelineBeats } from './ProductTimeline.web';
import { VisualizeBooking, visualizeBookingStyles, visualizeBookingBeats } from './VisualizeBooking.web';
import { GrowthStory, growthStoryStyles } from './GrowthStory.web';
import { ServiceCalendar, serviceCalendarStyles, serviceCalendarBeats } from './ServiceCalendar.web';
import { FrostedFolder, frostedFolderStyles, frostedFolderBeats } from './FrostedFolder.web';
import { DragCards, dragCardsStyles, dragCardsBeats } from './DragCards.web';
import { JournalCarousel, journalCarouselStyles, journalCarouselBeats } from './JournalCarousel.web';
import { ScrollStackingCards, scrollStackingCardsStyles, scrollStackingCardsBeats } from './ScrollStackingCards.web';
import { ScrollStackingTilt, scrollStackingTiltStyles, scrollStackingTiltBeats } from './ScrollStackingTilt.web';
import { WorksWheel, worksWheelStyles, worksWheelBeats } from './WorksWheel.web';
import { FeatureCarousel, featureCarouselStyles, featureCarouselBeats } from './FeatureCarousel.web';
import { ChartPie, chartPieStyles } from './ChartPie.web';
import { GlassCrews, glassCrewsStyles } from './GlassCrews.web';
import { RadialOrbital, radialOrbitalStyles, radialOrbitalBeats } from './RadialOrbital.web';
import { HowItWorks, howItWorksStyles } from './HowItWorks.web';
import { ImageComparison, imageComparisonStyles, imageComparisonBeats } from './ImageComparison.web';
import { PendulumWipe, pendulumWipeStyles, pendulumWipeBeats } from './PendulumWipe.web';
import { WorkflowTree, workflowTreeStyles, workflowTreeBeats } from './WorkflowTree.web';
import { glowingShadowStyles } from '@/components/ui/GlowingShadow.web';
import { progressiveFluxLoaderStyles } from '@/components/ui/ProgressiveFluxLoader.web';

export const presentationStyles = [
  productTimelineStyles, visualizeBookingStyles, growthStoryStyles, serviceCalendarStyles, frostedFolderStyles, dragCardsStyles, journalCarouselStyles,
  scrollStackingCardsStyles, scrollStackingTiltStyles, worksWheelStyles, featureCarouselStyles, chartPieStyles, glassCrewsStyles,
  radialOrbitalStyles, howItWorksStyles, imageComparisonStyles, pendulumWipeStyles, workflowTreeStyles, glowingShadowStyles,
  progressiveFluxLoaderStyles,
].join('\n');

type Common = { reduce: boolean; photos: Record<string, string>; beat?: number };

/** How many of Tim's beats a component takes for this visual (1 = a single settled pose). */
export function presentationBeats(id: PresentationId, v: VisualBlock): number {
  const n = (k: number) => Math.max(1, k);
  switch (v.primitive) {
    case 'timeline-track':
      if (id === 'service-calendar') return serviceCalendarBeats(v);
      if (id === 'visualize-booking') return n(visualizeBookingBeats(v));
      if (id === 'product-timeline') return n(productTimelineBeats(v));
      return 1;
    case 'evidence-list':
      switch (id) {
        case 'frosted-folder': return n(frostedFolderBeats(v));
        case 'drag-cards': return dragCardsBeats(v);
        case 'journal': return journalCarouselBeats(v);
        case 'stacking-cards': return scrollStackingCardsBeats(v);
        case 'stacking-tilt': return scrollStackingTiltBeats(v);
        case 'works-wheel': return worksWheelBeats(v);
        case 'feature-carousel': return featureCarouselBeats(v);
        default: return 1;
      }
    case 'cause-chain':
      if (id === 'workflow-tree') return workflowTreeBeats(v);
      if (id === 'orbital') return n(radialOrbitalBeats(v));
      return 1;
    case 'compare-pair': return id === 'pendulum-wipe' ? pendulumWipeBeats(v) : 1;
    case 'image-compare': return n(imageComparisonBeats(v));
    default: return 1;
  }
}

/** Draws `v` with the chosen presentation; falls back to nothing only when the id doesn't fit the primitive. */
export function PresentationView({ id, v, reduce, photos, beat }: Common & { id: PresentationId; v: VisualBlock }) {
  const p = { reduce, photos, beat };
  switch (v.primitive) {
    case 'timeline-track':
      if (id === 'visualize-booking') return <VisualizeBooking v={v} {...p} />;
      if (id === 'growth-story') return <GrowthStory v={v} {...p} />;
      if (id === 'service-calendar') return <ServiceCalendar v={v} {...p} />;
      return <ProductTimeline v={v} {...p} />;
    case 'evidence-list':
      switch (id) {
        case 'drag-cards': return <DragCards v={v} {...p} />;
        case 'journal': return <JournalCarousel v={v} {...p} />;
        case 'stacking-cards': return <ScrollStackingCards v={v} {...p} />;
        case 'stacking-tilt': return <ScrollStackingTilt v={v} {...p} />;
        case 'works-wheel': return <WorksWheel v={v} {...p} />;
        case 'feature-carousel': return <FeatureCarousel v={v} {...p} />;
        default: return <FrostedFolder v={v} {...p} />;
      }
    case 'proportion-donut': return <ChartPie v={v} {...p} />;
    case 'compare-pair':
      return id === 'pendulum-wipe' ? <PendulumWipe v={v} {...p} /> : <GlassCrews v={v} {...p} />;
    case 'cause-chain':
      if (id === 'how-it-works') return <HowItWorks v={v} {...p} />;
      if (id === 'workflow-tree') return <WorkflowTree v={v} {...p} />;
      return <RadialOrbital v={v} {...p} />;
    case 'image-compare': return <ImageComparison v={v} {...p} />;
    default: return null;
  }
}
