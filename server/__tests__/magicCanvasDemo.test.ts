/**
 * Magic Canvas demo world — gating + anchor resolution (Address Validation FIRST, geocode fallback only).
 * No provider calls: validation/geocoding are injected.
 */
import { isMagicCanvasDemoEnabled, resolveAnchor, type ResolveDeps } from '../routes/magicCanvasDemo';

jest.mock('../logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;
const LOCAL = { PUBLIC_BASE_URL: 'http://localhost:5000', SUPABASE_URL: 'http://127.0.0.1:54321' };

describe('isMagicCanvasDemoEnabled', () => {
  it('needs its own flag', () => {
    expect(isMagicCanvasDemoEnabled(env({ NODE_ENV: 'development' }))).toBe(false);
    expect(isMagicCanvasDemoEnabled(env({ NODE_ENV: 'development', MAGIC_CANVAS_DEMO_ENABLED: 'true' }))).toBe(true);
  });
  it('stays off in hosted production and on for the self-hosted loopback install', () => {
    expect(isMagicCanvasDemoEnabled(env({ NODE_ENV: 'production', MAGIC_CANVAS_DEMO_ENABLED: 'true', PUBLIC_BASE_URL: 'https://www.aspireos.app', SUPABASE_URL: 'https://x.supabase.co' }))).toBe(false);
    expect(isMagicCanvasDemoEnabled(env({ NODE_ENV: 'production', MAGIC_CANVAS_DEMO_ENABLED: 'true', ...LOCAL }))).toBe(true);
  });
});

describe('resolveAnchor', () => {
  const at = new Date().toISOString();
  const deps = (validate: ResolveDeps['validate'], geocode: ResolveDeps['geocode'] = jest.fn()): ResolveDeps => ({ validate, geocode });

  it('uses Address Validation coordinates and never calls geocoding when validation has a point', async () => {
    const geocode = jest.fn();
    const r = await resolveAnchor('200 West Park Avenue', deps(async () => ({ status: 'valid', formatted: 'x', coords: { lat: 30.44, lng: -84.28 }, fetchedAt: at }), geocode));
    expect(r).toEqual({ geocodeState: 'resolved', lat: 30.44, lng: -84.28, source: 'address_validation' });
    expect(geocode).not.toHaveBeenCalled();
  });

  it('falls back to geocoding only for a VALID address without a point', async () => {
    const geocode = jest.fn(async () => ({ coords: { lat: 30.5, lng: -84.2 } })) as unknown as ResolveDeps['geocode'];
    const r = await resolveAnchor('a', deps(async () => ({ status: 'valid', formatted: 'Canonical, FL', fetchedAt: at }), geocode));
    expect(r).toEqual({ geocodeState: 'resolved', lat: 30.5, lng: -84.2, source: 'geocoding_fallback' });
    expect(geocode).toHaveBeenCalledWith('Canonical, FL');
  });

  it.each(['needs_correction', 'unconfirmed', 'invalid', 'api_failure'] as const)('leaves %s addresses unresolved (no pin, no geocode)', async (status) => {
    const geocode = jest.fn();
    const r = await resolveAnchor('a', deps(async () => ({ status, fetchedAt: at }), geocode));
    expect(r).toEqual({ geocodeState: 'unresolved', reason: `address_${status}` });
    expect(geocode).not.toHaveBeenCalled();
  });

  it('accepts needs_correction only when the suggestion just adds ZIP+4 / formatting', async () => {
    const geocode = jest.fn();
    const input = '3840-300 North Monroe Street, Tallahassee, FL 32303, USA';
    const r = await resolveAnchor(input, deps(async () => ({
      status: 'needs_correction', formatted: '3840-300 North Monroe Street, Tallahassee, FL 32303-2179, USA',
      suggestedAddress: '3840-300 North Monroe Street, Tallahassee, FL 32303-2179, USA', coords: { lat: 30.48, lng: -84.29 }, fetchedAt: at,
    }), geocode));
    expect(r).toEqual({ geocodeState: 'resolved', lat: 30.48, lng: -84.29, source: 'address_validation' });
    expect(geocode).not.toHaveBeenCalled();
  });

  it('keeps a REAL correction unresolved', async () => {
    const r = await resolveAnchor('3840 North Monroe Street, Tallahassee, FL 32303', deps(async () => ({
      status: 'needs_correction', suggestedAddress: '3840 South Monroe Street, Tallahassee, FL 32301', coords: { lat: 1, lng: 2 }, fetchedAt: at,
    })));
    expect(r).toEqual({ geocodeState: 'unresolved', reason: 'address_needs_correction' });
  });

  it('reports a missing geocode honestly', async () => {
    const geocode = jest.fn(async () => ({})) as unknown as ResolveDeps['geocode'];
    const r = await resolveAnchor('a', deps(async () => ({ status: 'valid', fetchedAt: at }), geocode));
    expect(r).toEqual({ geocodeState: 'unresolved', reason: 'geocode_missing' });
  });
});
