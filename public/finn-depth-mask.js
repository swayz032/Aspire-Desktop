function startMaskWorker() {
  return new Promise((resolve, reject) => {
    const worker = new Worker('/finn-depth-mask-worker.js?v=2');
    const timeout = setTimeout(failed, 7000);
    function failed() {
      clearTimeout(timeout);
      worker.terminate();
      reject(new Error('The video segmentation worker could not initialize.'));
    }
    worker.onerror = failed;
    worker.onmessage = ({ data }) => {
      if (data.type !== 'ready') {
        failed();
        return;
      }
      clearTimeout(timeout);
      resolve(worker);
    };
  });
}

export async function createFinnRenderer(video, canvas) {
  const output = canvas.getContext('2d');
  const maskCanvas = document.createElement('canvas');
  const maskContext = maskCanvas.getContext('2d');
  if (!output || !maskContext) throw new Error('Transparent video is unavailable in this browser.');

  let worker;
  let segmenter;
  let loadingFallback;
  let processing = false;
  let closed = false;
  let lastMaskTimestamp = -Infinity;
  let maskPixels;
  let fade;
  let failure;
  let hasRendered = false;

  async function useFallback() {
    worker?.terminate();
    worker = undefined;
    const { createForegroundSegmenter } = await import('/finn-depth-segmentation.js?v=2');
    const fallback = await createForegroundSegmenter();
    if (closed) fallback.close();
    else segmenter = fallback;
  }

  function applyMask(mask) {
    if (!mask) return;
    if (!maskPixels || maskPixels.width !== mask.width || maskPixels.height !== mask.height) {
      maskCanvas.width = mask.width;
      maskCanvas.height = mask.height;
      maskPixels = maskContext.createImageData(mask.width, mask.height);
    }
    for (let i = 0; i < mask.alpha.length; i++) maskPixels.data[i * 4 + 3] = mask.alpha[i];
    maskContext.putImageData(maskPixels, 0, 0);
  }

  function workerFailed() {
    if (!closed && !loadingFallback) loadingFallback = useFallback().catch(error => { failure = error; });
  }

  function submitFrame(timestamp) {
    if (processing || !worker) return;
    processing = true;
    void createImageBitmap(video).then(frame => {
      if (closed || !worker) {
        frame.close();
        return;
      }
      try {
        worker.postMessage({ frame, timestamp }, [frame]);
      } catch (error) {
        frame.close();
        throw error;
      }
    }).catch(workerFailed);
  }

  function composite(frame, width, height, mask) {
    if (!mask || closed) return;
    applyMask(mask);
    if (canvas.width !== width || canvas.height !== height || !fade) {
      canvas.width = width;
      canvas.height = height;
      output.imageSmoothingQuality = 'high';
      fade = output.createLinearGradient(0, height * .87, 0, height);
      fade.addColorStop(0, '#fff');
      fade.addColorStop(1, '#fff0');
    }
    output.clearRect(0, 0, width, height);
    output.drawImage(frame, 0, 0, width, height);
    output.globalCompositeOperation = 'destination-in';
    output.drawImage(maskCanvas, 0, 0, width, height);
    output.fillStyle = fade;
    output.fillRect(0, 0, width, height);
    output.globalCompositeOperation = 'source-over';
    hasRendered = true;
  }

  try {
    if (typeof Worker !== 'function' || typeof createImageBitmap !== 'function') {
      throw new Error('Video frame processing in workers is unavailable.');
    }
    worker = await startMaskWorker();
    worker.onerror = workerFailed;
    worker.onmessage = ({ data }) => {
      processing = false;
      if (data.type !== 'mask') {
        workerFailed();
        return;
      }
      const { frame, mask } = data;
      if (!frame) return;
      try {
        composite(frame, frame.width, frame.height, mask);
      } catch {
        workerFailed();
      } finally {
        frame.close();
      }
    };
  } catch {
    await useFallback();
  }

  return {
    close() {
      closed = true;
      worker?.terminate();
      segmenter?.close();
    },
    draw() {
      if (failure) throw failure;
      const now = performance.now();
      if (now - lastMaskTimestamp >= (worker ? 38 : 100)) {
        lastMaskTimestamp = now;
        if (worker) submitFrame(now);
        else if (segmenter) composite(video, video.videoWidth, video.videoHeight, segmenter.segment(video, now));
      }
      return hasRendered;
    },
  };
}
