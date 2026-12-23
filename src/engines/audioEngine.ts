export interface AudioInfo {
  duration: number;
  sampleRate: number;
  channels: number;
  peaks: number[];
}

export interface AudioProcessOptions {
  trimStart: number; // seconds
  trimEnd: number; // seconds (0 = full duration)
  gainPercent: number; // 10..300
  normalize: boolean;
  channels: 1 | 2;
  bitDepth: 16 | 24;
  sampleRate: 22050 | 44100 | 48000;
}

function getAudioContext(): AudioContext {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) throw new Error('Bu tarayıcı Web Audio API desteklemiyor.');
  return new Ctx();
}

export async function decodeAudioMetadata(file: File): Promise<AudioInfo> {
  const ctx = getAudioContext();
  try {
    const arr = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arr);
    const channelData = audioBuffer.getChannelData(0);
    const barCount = 72;
    const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
    const peaks: number[] = [];
    for (let i = 0; i < barCount; i++) {
      let max = 0;
      const start = i * blockSize;
      const end = Math.min(channelData.length, start + blockSize);
      for (let j = start; j < end; j++) {
        const v = Math.abs(channelData[j]);
        if (v > max) max = v;
      }
      peaks.push(max);
    }
    return {
      duration: audioBuffer.duration,
      sampleRate: audioBuffer.sampleRate,
      channels: audioBuffer.numberOfChannels,
      peaks,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

function encodeWavFromBuffer(buffer: AudioBuffer, bitDepth: 16 | 24): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      if (bitDepth === 16) {
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      } else {
        const val = Math.round(s < 0 ? s * 0x800000 : s * 0x7fffff);
        view.setUint8(offset++, val & 0xff);
        view.setUint8(offset++, (val >> 8) & 0xff);
        view.setUint8(offset++, (val >> 16) & 0xff);
      }
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function processAudioToWav(
  file: File,
  options: AudioProcessOptions
): Promise<{ blob: Blob; duration: number; sampleRate: number; channels: number }> {
  const ctx = getAudioContext();
  try {
    const arr = await file.arrayBuffer();
    const source = await ctx.decodeAudioData(arr);

    const startSec = Math.max(0, Math.min(source.duration - 0.05, options.trimStart));
    const endSec =
      options.trimEnd > startSec && options.trimEnd <= source.duration
        ? options.trimEnd
        : source.duration;
    const clipDuration = Math.max(0.05, endSec - startSec);

    const targetRate = options.sampleRate || source.sampleRate;
    const targetFrames = Math.max(1, Math.floor(clipDuration * targetRate));
    const offline = new OfflineAudioContext(options.channels, targetFrames, targetRate);

    const srcNode = offline.createBufferSource();
    srcNode.buffer = source;

    const gainNode = offline.createGain();
    gainNode.gain.value = Math.max(0.05, Math.min(4, options.gainPercent / 100));

    srcNode.connect(gainNode);
    gainNode.connect(offline.destination);
    srcNode.start(0, startSec, clipDuration);

    const rendered = await offline.startRendering();

    if (options.normalize) {
      let peak = 0;
      for (let c = 0; c < rendered.numberOfChannels; c++) {
        const data = rendered.getChannelData(c);
        for (let i = 0; i < data.length; i++) {
          const abs = Math.abs(data[i]);
          if (abs > peak) peak = abs;
        }
      }
      if (peak > 0.0001) {
        const normGain = 0.96 / peak;
        for (let c = 0; c < rendered.numberOfChannels; c++) {
          const data = rendered.getChannelData(c);
          for (let i = 0; i < data.length; i++) {
            data[i] = Math.max(-1, Math.min(1, data[i] * normGain));
          }
        }
      }
    }

    const blob = encodeWavFromBuffer(rendered, options.bitDepth);
    return {
      blob,
      duration: rendered.duration,
      sampleRate: rendered.sampleRate,
      channels: rendered.numberOfChannels,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function mergeAudioFilesToWav(
  files: File[],
  sampleRate: 44100 | 48000 = 44100,
  channels: 1 | 2 = 2,
  bitDepth: 16 | 24 = 16
): Promise<{ blob: Blob; duration: number }> {
  if (files.length < 2) throw new Error('Birleştirmek için en az 2 ses dosyası seçin.');
  const ctx = getAudioContext();
  try {
    const decoded: AudioBuffer[] = [];
    let totalDuration = 0;
    for (const f of files) {
      const buf = await ctx.decodeAudioData(await f.arrayBuffer());
      decoded.push(buf);
      totalDuration += buf.duration;
    }

    const totalFrames = Math.max(1, Math.floor(totalDuration * sampleRate));
    const offline = new OfflineAudioContext(channels, totalFrames, sampleRate);
    let cursor = 0;
    for (const buf of decoded) {
      const node = offline.createBufferSource();
      node.buffer = buf;
      node.connect(offline.destination);
      node.start(cursor);
      cursor += buf.duration;
    }

    const rendered = await offline.startRendering();
    return {
      blob: encodeWavFromBuffer(rendered, bitDepth),
      duration: rendered.duration,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
