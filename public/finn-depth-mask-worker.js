const segmenter = import('/finn-depth-segmentation.js?v=2')
  .then(module => module.createForegroundSegmenter());
let input;
let context;

segmenter.then(() => postMessage({ type: 'ready' }), () => postMessage({ type: 'error' }));

self.onmessage = async ({ data: { frame, timestamp } }) => {
  let transferred = false;
  try {
    const width = Math.min(frame.width, 384);
    const height = Math.round(frame.height * width / frame.width);
    if (!input || input.width !== width || input.height !== height) {
      input = new OffscreenCanvas(width, height);
      context = input.getContext('2d', { alpha: false });
    }
    context.drawImage(frame, 0, 0, width, height);
    const mask = (await segmenter).segment(input, timestamp);
    if (mask) {
      postMessage({ type: 'mask', frame, mask }, [frame, mask.alpha.buffer]);
      transferred = true;
    } else {
      postMessage({ type: 'mask', mask: null });
    }
  } catch {
    postMessage({ type: 'error' });
  } finally {
    if (!transferred) frame.close();
  }
};
