declare module 'sherpa-onnx-node' {
  export interface SherpaOnnxStream {
    acceptWaveform: (wave: { samples: Float32Array; sampleRate: number }) => void;
  }

  export class OfflineRecognizer {
    static createAsync(config: unknown): Promise<OfflineRecognizer>;
    createStream(): SherpaOnnxStream;
    decodeAsync(stream: SherpaOnnxStream): Promise<void>;
    getResult(stream: SherpaOnnxStream): { text: string };
  }

  export class OfflineTts {
    static createAsync(config: unknown): Promise<OfflineTts>;
    generateAsync(request: { text: string; generationConfig: { sid: number; speed: number; numSteps: number; extra: { lang: string } } }): Promise<{ samples: Float32Array; sampleRate: number }>;
  }

  export class Vad {
    constructor(config: unknown, bufferSizeInSeconds: number);
    acceptWaveform(samples: Float32Array): void;
    isDetected(): boolean;
    isEmpty(): boolean;
    clear(): void;
    reset(): void;
  }

  const sherpa: { OfflineRecognizer: typeof OfflineRecognizer; OfflineTts: typeof OfflineTts; Vad: typeof Vad };

  export default sherpa;
}
