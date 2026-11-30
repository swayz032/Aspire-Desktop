export function createAnamChromaRenderer(video: HTMLVideoElement, canvas: HTMLCanvasElement, nativeSize?: boolean, maxWidth?: number): () => void;
export function keyAnamFrame(rgba: Uint8ClampedArray, width: number, height: number, nativeSize?: boolean, coverage?: Uint8ClampedArray): Uint8ClampedArray | undefined;
