/**
 * Magic Canvas local demo world — development-only read model (Magic Canvas V1.1, Portal One).
 *
 *   GET /api/dev/magic-canvas/world → fictional Capital Ridge Construction projects with map anchors
 *
 * NOT production data. Mounted only when MAGIC_CANVAS_DEMO_ENABLED=true and the server is either
 * non-production or the self-hosted loopback install; every request must come from loopback with an
 * authenticated session. The fixture lives in the untracked dev/magic-canvas-demo folder, so it never
 * ships with a deployment.
 *
 * Anchors: the six public demo addresses are geographic anchors only. Each goes through Google Address
 * Validation FIRST (locked rule); Geocoding is only a fallback when a VALID address returns no point.
 * Anything not 'valid' stays unresolved (no pin; the client keeps it in the list). The address string
 * and public location name never leave the server — the client gets coordinates only.
 */
import { Router, type Request, type Response } from 'express';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { logger } from '../logger';
import { isLoopbackAddress, isLoopbackDeployment } from './testTim';
import { validateAddress } from '../serviceHub/property/googleAddressValidationClient';
import { geocodeAddress } from '../serviceHub/property/googleGeocodingClient';

const DEMO_DIR = resolve(__dirname, '..', '..', 'dev', 'magic-canvas-demo');

export function isMagicCanvasDemoEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.MAGIC_CANVAS_DEMO_ENABLED !== 'true') return false;
  return env.NODE_ENV !== 'production' || isLoopbackDeployment(env);
}

type FixtureProject = {
  id: string; name: string; type: string; lifecycle: 'active' | 'upcoming' | 'completed';
  health: 'on_track' | 'attention' | 'watch' | 'unknown'; progressPercent: number; progressBasis: string;
  currentTask: string; nextMilestone: string; nextMilestoneDate: string; crewId: string | null;
  heroAssetId: string; evidenceIds: string[];
  anchor: { address: string; offlineSchematicXY: [number, number] };
};
type FixtureSchedule = { id: string; projectId: string; crewId: string | null; task: string; start: string; end: string; status: string; dependsOn: string[] };
type FixtureCrew = { id: string; name: string; headcount: number; skills: string[]; loadedHourlyRatePerWorkerCents: number };
type FixtureBudget = { id: string; projectId: string; contingencyReserveCents: number; reserveIncludedInEac: boolean; currency: string; contractCents: number; actualCostCents: number; remainingOpenCommitmentCents: number; uncommittedEtcCents: number; eacCents: number; projectedProfitCents: number; profitFloorCents: number; marginBasisPoints: number; definition: string; asOf: string };
type FixtureQuote = { id: string; supplierId: string; projectId: string; material: string; priceCents: number; estimatedDelivery: string; availability: string; specMatch: string; evidenceId: string };
type FixtureSupplier = { id: string; name: string; address: string; offlineSchematicXY: [number, number] };
type FixtureEquipment = { id: string; name: string; projectId: string; crewId: string; state: string };
type FixtureEvidence = { id: string; type: string; subjectId: string; claim: string; asOf: string };
type FixtureDelay = { projectId: string; orderId: string; scheduleId: string; crewId: string; affectedWorkers: number; affectedHoursPerWorker: number; loadedRateCents: number; potentialIdleCostCents: number; alternativeQuoteId: string; alternativePremiumCents: number; netPotentialAvoidedCostCents: number; baselineProfitCents: number; delayProfitCents: number; replacementProfitCents: number; assumptions: string[]; recommendation: string };
type WorkforcePlanning = { basis: string; asOf: string; hoursPerDay: number; workingDays: string[]; addedWorkerProductivity: { sameTrade: number; note: string }; projects: Record<string, { remainingLaborHours: number; requiredSkills: string[]; leadAvailable: boolean }> };
type FixtureOrder = { id: string; projectId: string; supplierId: string; material: string; committedPriceCents: number; plannedDelivery: string; reportedDelivery: string; status: string };
type Fixture = {
  mode: string; tenantId: string; companyName: string; timezone: string; clock: string; revision: number;
  projects: FixtureProject[]; schedule: FixtureSchedule[]; crews: FixtureCrew[]; orders: FixtureOrder[];
  budgets: FixtureBudget[]; quotes: FixtureQuote[]; suppliers: FixtureSupplier[]; equipment: FixtureEquipment[];
  evidence: FixtureEvidence[]; delayScenario: FixtureDelay; workforcePlanning?: WorkforcePlanning;
};

export type AnchorResolution =
  | { geocodeState: 'resolved'; lat: number; lng: number; source: 'address_validation' | 'geocoding_fallback' }
  | { geocodeState: 'unresolved'; reason: string };

export type ResolveDeps = {
  validate: typeof validateAddress;
  geocode: typeof geocodeAddress;
};

/** Comparable form of an address: case, punctuation, ZIP+4 suffix and country stripped. */
export function addressKey(address: string): string {
  return address.toUpperCase()
    .replace(/\b(\d{5})-\d{4}\b/g, '$1')
    .replace(/,?\s*(USA|UNITED STATES)\s*$/, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

/**
 * Validation first; geocode only as a fallback for a VALID address without coordinates.
 * 'needs_correction' is accepted ONLY when Google's suggestion is the same address once ZIP+4 and
 * formatting are ignored (e.g. 32303 → 32303-2179). Any real correction stays unresolved.
 */
export async function resolveAnchor(address: string, deps: ResolveDeps): Promise<AnchorResolution> {
  const verdict = await deps.validate(address);
  const suggestion = verdict.suggestedAddress ?? verdict.formatted;
  if (verdict.status === 'needs_correction' && verdict.coords && suggestion && addressKey(suggestion) === addressKey(address)) {
    return { geocodeState: 'resolved', ...verdict.coords, source: 'address_validation' };
  }
  if (verdict.status !== 'valid') return { geocodeState: 'unresolved', reason: `address_${verdict.status}` };
  if (verdict.coords) return { geocodeState: 'resolved', ...verdict.coords, source: 'address_validation' };
  const geo = await deps.geocode(verdict.formatted || address);
  if (geo.coords) return { geocodeState: 'resolved', ...geo.coords, source: 'geocoding_fallback' };
  return { geocodeState: 'unresolved', reason: 'geocode_missing' };
}

type ManifestAsset = { id: string; projectId: string; path: string; role: string; allowedView?: string; sha256: string; localOnly: boolean };

/**
 * Bundled project imagery (V1.0.2 manifest). Served only by manifest ID, only when the bytes still
 * match the manifest SHA-256 (verified once per process), and only from the local demo folder.
 */
function createAssetStore(dir: string = DEMO_DIR) {
  const verified = new Map<string, Buffer>();
  let manifest: Map<string, ManifestAsset> | null = null;
  const load = () => {
    if (manifest) return manifest;
    const file = join(dir, 'image_manifest.json');
    if (!existsSync(file)) throw new Error('MAGIC_CANVAS_MANIFEST_MISSING');
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { assets: ManifestAsset[] };
    manifest = new Map(parsed.assets.filter((a) => a.localOnly).map((a) => [a.id, a]));
    return manifest;
  };
  return {
    get(id: string): Buffer | null {
      const cached = verified.get(id);
      if (cached) return cached;
      const asset = load().get(id);
      if (!asset || !/^assets\/generated\/[a-z0-9-]+\.webp$/.test(asset.path)) return null;
      const file = join(dir, asset.path);
      if (!existsSync(file)) return null;
      const bytes = readFileSync(file);
      if (createHash('sha256').update(bytes).digest('hex') !== asset.sha256) {
        logger.warn('[MagicCanvasDemo] asset checksum mismatch; refusing to serve', { id });
        return null;
      }
      verified.set(id, bytes);
      return bytes;
    },
    /** Labelled alternates (Living Project History): never a job's current photo; the view says what each one is. */
    alternates(): { assetId: string; projectId: string; view: string }[] {
      return [...load().values()]
        .filter((a) => a.role === 'alternate' && typeof a.allowedView === 'string')
        .map((a) => ({ assetId: a.id, projectId: a.projectId, view: a.allowedView as string }));
    },
  };
}

function loadFixture(): Fixture {
  const file = join(DEMO_DIR, 'demo_world.json');
  if (!existsSync(file)) throw new Error('MAGIC_CANVAS_FIXTURE_MISSING');
  const world = JSON.parse(readFileSync(file, 'utf8')) as Fixture;
  if (world.mode !== 'local_demo' || world.tenantId !== 'demo-tallahassee') throw new Error('INVALID_DEMO_SCOPE');
  return world;
}

export function createMagicCanvasDemoRouter(deps: ResolveDeps = { validate: validateAddress, geocode: geocodeAddress }): Router {
  const router = Router();
  const anchors = new Map<string, Promise<AnchorResolution>>(); // per-process cache: 6 lookups per server start
  const assets = createAssetStore();

  const guard = (req: Request, res: Response): boolean => {
    if (!isLoopbackAddress(req.socket.remoteAddress)) { res.status(403).json({ error: 'MAGIC_CANVAS_LOOPBACK_ONLY' }); return false; }
    if (!(req as { authenticatedUserId?: string }).authenticatedUserId) { res.status(401).json({ error: 'AUTH_REQUIRED' }); return false; }
    return true;
  };

  router.get('/api/dev/magic-canvas/assets/:assetId', (req: Request, res: Response) => {
    if (!guard(req, res)) return;
    let bytes: Buffer | null = null;
    try { bytes = assets.get(String(req.params.assetId)); } catch { bytes = null; }
    if (!bytes) return res.status(404).json({ error: 'ASSET_NOT_FOUND' });
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(bytes);
  });

  router.get('/api/dev/magic-canvas/world', async (req: Request, res: Response) => {
    if (!guard(req, res)) return;

    let world: Fixture;
    try {
      world = loadFixture();
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'MAGIC_CANVAS_FIXTURE_MISSING' });
    }

    const projects = await Promise.all(world.projects.map(async (p) => {
      if (!anchors.has(p.id)) {
        const pending = resolveAnchor(p.anchor.address, deps).catch((): AnchorResolution => ({ geocodeState: 'unresolved', reason: 'lookup_failed' }));
        anchors.set(p.id, pending);
        pending.then((r) => { if (r.geocodeState === 'unresolved') anchors.delete(p.id); }); // retry next load
      }
      const anchor = await anchors.get(p.id)!;
      const { anchor: _anchor, ...rest } = p;
      return {
        ...rest,
        // The job-site street address is shown on the job's Overview (founder, 2026-12-01: "show demo address").
        // Supplier addresses below are real stores and still never leave the server.
        address: p.anchor.address,
        anchor: anchor.geocodeState === 'resolved'
          ? { geocodeState: 'resolved' as const, lat: anchor.lat, lng: anchor.lng, schematicXY: p.anchor.offlineSchematicXY }
          : { geocodeState: 'unresolved' as const, reason: anchor.reason, schematicXY: p.anchor.offlineSchematicXY },
      };
    }));

    // Supplier anchors (Spatial Discovery): same validation-first rule; names stay fictional and the
    // real-store address / store name never leave the server — coordinates only.
    const suppliers = await Promise.all(world.suppliers.map(async (v) => {
      if (!anchors.has(v.id)) {
        const pending = resolveAnchor(v.address, deps).catch((): AnchorResolution => ({ geocodeState: 'unresolved', reason: 'lookup_failed' }));
        anchors.set(v.id, pending);
        pending.then((r) => { if (r.geocodeState === 'unresolved') anchors.delete(v.id); });
      }
      const anchor = await anchors.get(v.id)!;
      return {
        id: v.id,
        name: v.name,
        anchor: anchor.geocodeState === 'resolved'
          ? { geocodeState: 'resolved' as const, lat: anchor.lat, lng: anchor.lng, schematicXY: v.offlineSchematicXY }
          : { geocodeState: 'unresolved' as const, reason: anchor.reason, schematicXY: v.offlineSchematicXY },
      };
    }));

    let alternateAssets: { assetId: string; projectId: string; view: string }[] = [];
    try { alternateAssets = assets.alternates().filter((a) => world.projects.some((p) => p.id === a.projectId)); } catch { alternateAssets = []; }

    const unresolved = [...projects, ...suppliers].filter((p) => p.anchor.geocodeState !== 'resolved').map((p) => p.id);
    if (unresolved.length) logger.warn('[MagicCanvasDemo] unresolved anchors', { unresolved });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      mode: world.mode,
      synthetic: true,
      companyName: world.companyName,
      timezone: world.timezone,
      asOf: world.clock,
      revision: world.revision,
      projects,
      alternateAssets,
      // Read-only context for the project view's single plain-language insight (no costs/rates here).
      schedule: world.schedule.map(({ id, projectId, crewId, task, start, end, status, dependsOn }) => ({ id, projectId, crewId, task, start, end, status, dependsOn })),
      crews: world.crews.map(({ id, name, headcount, skills, loadedHourlyRatePerWorkerCents }) => ({ id, name, headcount, skills, loadedHourlyRatePerWorkerCents })),
      orders: world.orders.map(({ id, projectId, supplierId, material, committedPriceCents, plannedDelivery, reportedDelivery, status }) =>
        ({ id, projectId, supplierId, material, committedPriceCents, plannedDelivery, reportedDelivery, status })),
      suppliers,
      // Project tabs (Money / Materials / Crew / Files). Supplier names only — their real-store
      // anchor addresses never leave the server.
      budgets: world.budgets.map(({ id, projectId, currency, contractCents, actualCostCents, remainingOpenCommitmentCents, uncommittedEtcCents, eacCents, projectedProfitCents, profitFloorCents, marginBasisPoints, contingencyReserveCents, reserveIncludedInEac, definition, asOf }) =>
        ({ id, projectId, currency, contractCents, actualCostCents, remainingOpenCommitmentCents, uncommittedEtcCents, eacCents, projectedProfitCents, profitFloorCents, marginBasisPoints, contingencyReserveCents, reserveIncludedInEac, definition, asOf })),
      quotes: world.quotes.map(({ id, supplierId, projectId, material, priceCents, estimatedDelivery, availability, specMatch, evidenceId }) => ({
        id, projectId, supplierId, material, priceCents, estimatedDelivery, availability, specMatch, evidenceId,
        supplierName: world.suppliers.find((v) => v.id === supplierId)?.name ?? 'Unknown supplier',
      })),
      equipment: world.equipment.map(({ id, name, projectId, crewId, state }) => ({ id, name, projectId, crewId, state })),
      evidence: world.evidence.map(({ id, type, subjectId, claim, asOf }) => ({ id, type, subjectId, claim, asOf })),
      delayScenario: (({ projectId, orderId, scheduleId, crewId, affectedWorkers, affectedHoursPerWorker, loadedRateCents, potentialIdleCostCents, alternativeQuoteId, alternativePremiumCents, netPotentialAvoidedCostCents, baselineProfitCents, delayProfitCents, replacementProfitCents, assumptions, recommendation }) =>
        ({ projectId, orderId, scheduleId, crewId, affectedWorkers, affectedHoursPerWorker, loadedRateCents, potentialIdleCostCents, alternativeQuoteId, alternativePremiumCents, netPotentialAvoidedCostCents, baselineProfitCents, delayProfitCents, replacementProfitCents, assumptions, recommendation }))(world.delayScenario),
      workforcePlanning: world.workforcePlanning ?? null,
    });
  });

  return router;
}
