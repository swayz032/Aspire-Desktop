/**
 * Visual Asset Intelligence (Magic Canvas, 2026-12-02). Imagery is a storytelling capability, not decoration: the
 * composition engine asks for a SUBJECT ("materials", "crew", "equipment"…) and gets back the best honest image for it.
 *
 * Hierarchy (first that has the subject wins):
 *   1 customer-project  the customer's own photos — and CONTEXTUAL CLOSE-UPS of them (a job with one photo still has
 *                       its crew, its materials and its equipment in it: regions are metadata on the photo)
 *   2 supplier          verified supplier / manufacturer product imagery (licensed)
 *   3 library           Aspire's curated, licensed library
 *   4 stock             licensed stock (Pexels / Unsplash …) — SERVER-SIDE ONLY (keys, terms, caching rules)
 *   5 generated         AI-generated concept imagery, when nothing else fits
 *   6 none              a premium non-photographic composition (the engine never waits on an image)
 *
 * Honesty rules (enforced here, not by callers):
 *   - anything that is NOT the customer's own project carries a visible label ("Example photo" / "Illustration") and
 *     may only illustrate WHAT something is — never a claim about the customer's site, crew, materials or supplier;
 *   - every asset carries provenance (origin, license, attribution, source URL, restrictions);
 *   - external queries are GENERIC (`genericQuery`): built only from the subject + industry — the type makes it
 *     impossible to pass a customer name, address or amount.
 * Pure and synchronous for local providers; network providers plug in behind the same interface on the backend.
 */

export type AssetSubject = 'site' | 'crew' | 'roof' | 'materials' | 'equipment' | 'delivery';
export type AssetTier = 'customer-project' | 'supplier' | 'library' | 'stock' | 'generated';
export const TIER_ORDER: readonly AssetTier[] = ['customer-project', 'supplier', 'library', 'stock', 'generated'];

export type Provenance = {
  origin: AssetTier;
  license: string;
  attribution?: string;
  sourceUrl?: string;
  /** True only for the customer's own project imagery. */
  isCustomerProject: boolean;
  restrictions?: string[];
};

/** A part of an image, in fractions of its width/height. */
export type Region = { x: number; y: number; w: number; h: number; caption?: string };

export type VisualAsset = {
  id: string;
  src: string;
  subjects: AssetSubject[];
  projectId?: string;
  industry?: string;
  width?: number;
  height?: number;
  regions?: Partial<Record<AssetSubject, Region>>;
  provenance: Provenance;
};

export type AssetQuery = { subject: AssetSubject; projectId?: string; industry?: string };

export type ImageryChoice =
  | { kind: 'photo'; tier: AssetTier; asset: VisualAsset; region: Region | null; label: string | null; caption: string | null }
  | { kind: 'none'; tier: 'none' };

export interface AssetProvider {
  tier: AssetTier;
  find(q: AssetQuery): VisualAsset[];
}

const LABEL: Record<AssetTier, string | null> = {
  'customer-project': null, supplier: 'Supplier photo', library: 'Example photo', stock: 'Example photo', generated: 'Illustration',
};

/** The best honest image for a subject, or none. Deterministic. */
export function chooseImagery(q: AssetQuery, providers: readonly AssetProvider[]): ImageryChoice {
  for (const tier of TIER_ORDER) {
    for (const p of providers.filter((x) => x.tier === tier)) {
      const hit = p.find(q)[0];
      if (!hit) continue;
      const region = q.subject === 'site' ? null : hit.regions?.[q.subject] ?? null;
      const own = hit.provenance.isCustomerProject && tier === 'customer-project';
      return { kind: 'photo', tier, asset: hit, region, label: own ? null : LABEL[tier] ?? 'Example photo', caption: region?.caption ?? null };
    }
  }
  return { kind: 'none', tier: 'none' };
}

const SUBJECT_WORDS: Record<AssetSubject, string> = {
  site: 'job site', crew: 'crew at work', roof: 'roof work', materials: 'building materials', equipment: 'construction equipment', delivery: 'material delivery truck',
};
/** The only query an external provider ever sees: subject + industry. No names, addresses or amounts can reach it. */
export const genericQuery = (q: Pick<AssetQuery, 'subject' | 'industry'>): string => `${q.industry ?? 'construction'} ${SUBJECT_WORDS[q.subject]}`.trim();

/** The customer's own project photos (and their regions). A region makes a subject available as a close-up. */
export function projectPhotoProvider(assets: readonly VisualAsset[]): AssetProvider {
  return {
    tier: 'customer-project',
    find: (q) => assets.filter((a) => a.projectId === q.projectId && (q.subject === 'site' || a.subjects.includes(q.subject) || !!a.regions?.[q.subject])),
  };
}

/** A local, licensed library (curated by Aspire). Empty until assets with recorded licenses are added. */
export function libraryProvider(assets: readonly VisualAsset[]): AssetProvider {
  return { tier: 'library', find: (q) => assets.filter((a) => a.subjects.includes(q.subject) && (!q.industry || !a.industry || a.industry === q.industry)) };
}

/**
 * Stock providers (Pexels, Unsplash…) run on the BACKEND only: API keys, attribution, hot-link and caching rules
 * differ per provider. The client never calls them; this placeholder keeps the hierarchy honest until it is wired.
 */
export function stockProviderPlaceholder(): AssetProvider {
  return { tier: 'stock', find: () => [] };
}
