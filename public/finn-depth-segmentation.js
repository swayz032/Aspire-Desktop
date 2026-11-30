export async function createForegroundSegmenter() {
  const { FilesetResolver, ImageSegmenter } = await import('/vendor/mediapipe-vision/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks('/vendor/mediapipe-vision/wasm');
  const segmenter = await ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/finance-story/selfie-segmenter-landscape.tflite', delegate: 'CPU' },
    runningMode: 'VIDEO',
    outputCategoryMask: false,
    outputConfidenceMasks: true,
  });
  let filtered;
  let previousWidth = 0;
  let previousHeight = 0;

  return {
    close: () => segmenter.close(),
    segment(frame, timestamp) {
      let mask = null;
      segmenter.segmentForVideo(frame, timestamp, result => {
        const masks = result.confidenceMasks;
        const person = masks?.[1] ?? masks?.[0];
        if (!person) return;
        const confidence = person.getAsFloat32Array();
        const { width, height } = person;
        const firstFrame = width !== previousWidth || height !== previousHeight;
        if (firstFrame) {
          filtered = new Float32Array(confidence.length);
          previousWidth = width;
          previousHeight = height;
        }
        const alpha = new Uint8ClampedArray(confidence.length);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const i = y * width + x;
            const nearby = Math.min(confidence[i],
              confidence[x > 0 ? i - 1 : i], confidence[x < width - 1 ? i + 1 : i],
              confidence[y > 0 ? i - width : i], confidence[y < height - 1 ? i + width : i]);
            // Pull the matte slightly inside the silhouette to remove background bleed.
            const current = confidence[i] * .25 + nearby * .75;
            const change = current - filtered[i];
            filtered[i] = firstFrame ? current : filtered[i] + change * (Math.abs(change) > .28 ? .88 : .4);
            const weight = Math.max(0, Math.min(1, (filtered[i] - .48) / .32));
            alpha[i] = 255 * weight * weight * (3 - 2 * weight);
          }
        }
        mask = { width, height, alpha };
      });
      return mask;
    },
  };
}
