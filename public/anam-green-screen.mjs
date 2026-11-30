/** Remove green spill and write the alpha channel in place. */
export function keyAnamFrame(rgba, width, height, nativeSize = false, coverage) {
  if (nativeSize) {
    if (coverage?.length !== width * height) coverage = new Uint8ClampedArray(width * height);
    for (let i = 0; i < coverage.length; i++) {
      const p = i * 4;
      const spill = rgba[p + 1] - Math.max(rgba[p], rgba[p + 2]);
      const key = Math.max(0, Math.min(1, (spill - 7) / 40));
      coverage[i] = 255 * (1 - key * key * (3 - 2 * key));
    }
    for (let y = 2; y < height - 2; y++) {
      const fade = Math.max(0, Math.min(1, (height - y - 1) / (height * .1)));
      for (let x = 2; x < width - 2; x++) {
        const i = y * width + x;
        const p = i * 4;
        // Contract the key by two source pixels to cut away the mixed-color rim.
        const edge = Math.min(coverage[i - 2], coverage[i + 2], coverage[i - width * 2], coverage[i + width * 2]);
        rgba[p + 3] = Math.min(coverage[i], edge) * fade;
        if (edge < 255 || coverage[i] < 255) {
          const neutral = (rgba[p] + rgba[p + 2]) * .5 + 6;
          rgba[p + 1] = Math.min(rgba[p + 1], neutral);
        }
      }
    }
    // The outer pixels have no matching neighbors to key.
    for (let x = 0; x < width; x++) {
      for (const y of [0, 1, height - 2, height - 1]) rgba[(y * width + x) * 4 + 3] = 0;
    }
    for (let y = 2; y < height - 2; y++) {
      for (const x of [0, 1, width - 2, width - 1]) rgba[(y * width + x) * 4 + 3] = 0;
    }
    return coverage;
  }
  for (let y = 0; y < height; y++) {
    const fade = Math.max(0, Math.min(1, (height - y - 1) / (height * 0.1)));
    const end = (y + 1) * width * 4;
    for (let pixel = y * width * 4; pixel < end; pixel += 4) {
      const green = rgba[pixel + 1];
      const spill = green - Math.max(rgba[pixel], rgba[pixel + 2]);
      const key = Math.max(0, Math.min(1, (spill - 14) / 58));
      rgba[pixel + 1] = green - Math.max(0, spill);
      rgba[pixel + 3] = 255 * (1 - key * key * (3 - 2 * key)) * fade;
    }
  }
  return coverage;
}

/** Build one renderer per HTML video element. */
export function createAnamChromaRenderer(video, canvas, nativeSize = false, maxWidth = 720) {
  const source = document.createElement('canvas');
  const context = source.getContext('2d', { willReadFrequently: true });
  const output = canvas.getContext('2d');
  if (!context || !output) throw new Error('This browser could not start transparent video.');
  let coverage;

  return () => {
    const width = nativeSize ? video.videoWidth : Math.min(video.videoWidth, maxWidth);
    const height = Math.round(video.videoHeight * width / video.videoWidth);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = source.width = width;
      canvas.height = source.height = height;
    }
    context.drawImage(video, 0, 0, width, height);
    const frame = context.getImageData(0, 0, width, height);
    coverage = keyAnamFrame(frame.data, width, height, nativeSize, coverage);
    output.putImageData(frame, 0, 0);
  };
}
