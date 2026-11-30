class WakePhraseCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(10 * Math.round(sampleRate / 100));
    this.length = 0;
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const sample of input) {
      this.samples[this.length++] = sample;
      if (this.length === this.samples.length) {
        this.port.postMessage(this.samples, [this.samples.buffer]);
        this.samples = new Float32Array(this.length);
        this.length = 0;
      }
    }
    return true;
  }
}

registerProcessor('aspire-wake-phrase', WakePhraseCapture);
