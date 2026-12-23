import { GpuInfo } from '../types/byconverter';

export async function detectHardwareCapabilities(): Promise<GpuInfo> {
  let vendor = 'Bilinmiyor / Unknown';
  let renderer = 'Yazılım İşleyici / Software Renderer';

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        vendor = String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || vendor);
        renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || renderer);
      } else {
        vendor = String(gl.getParameter(gl.VENDOR) || vendor);
        renderer = String(gl.getParameter(gl.RENDERER) || renderer);
      }
    }
  } catch {
    // Fallback quietly when WebGL is disabled
  }

  const combined = `${vendor} ${renderer}`.toLowerCase();
  let detectedBrand: GpuInfo['detectedBrand'] = 'unknown';
  if (combined.includes('nvidia') || combined.includes('geforce') || combined.includes('rtx') || combined.includes('gtx')) {
    detectedBrand = 'nvidia';
  } else if (combined.includes('amd') || combined.includes('radeon') || combined.includes('ati')) {
    detectedBrand = 'amd';
  } else if (combined.includes('intel') || combined.includes('iris') || combined.includes('uhd')) {
    detectedBrand = 'intel';
  } else if (combined.includes('apple') || combined.includes('m1') || combined.includes('m2') || combined.includes('m3')) {
    detectedBrand = 'apple';
  }

  const cpuCores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
  const deviceMemoryGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory) || null
      : null;

  const codecCandidates = [
    { label: 'H.264 (AVC Baseline)', codec: 'avc1.42001E' },
    { label: 'H.265 (HEVC Main)', codec: 'hvc1.1.6.L93.B0' },
    { label: 'VP8', codec: 'vp8' },
    { label: 'VP9 Profile 0', codec: 'vp09.00.10.08' },
    { label: 'AV1 Main', codec: 'av01.0.04M.08' },
  ];

  const supportedCodecs: GpuInfo['supportedCodecs'] = [];
  const webCodecsAvailable = typeof window !== 'undefined' && 'VideoEncoder' in window;

  if (webCodecsAvailable) {
    const VE = (window as unknown as {
      VideoEncoder: {
        isConfigSupported: (cfg: Record<string, unknown>) => Promise<{ supported?: boolean }>;
      };
    }).VideoEncoder;

    for (const c of codecCandidates) {
      let supported = false;
      let hw = false;
      try {
        const hwCheck = await VE.isConfigSupported({
          codec: c.codec,
          width: 1280,
          height: 720,
          bitrate: 2_500_000,
          framerate: 30,
          hardwareAcceleration: 'prefer-hardware',
        });
        if (hwCheck.supported) {
          supported = true;
          hw = true;
        } else {
          const swCheck = await VE.isConfigSupported({
            codec: c.codec,
            width: 1280,
            height: 720,
            bitrate: 2_500_000,
            framerate: 30,
            hardwareAcceleration: 'prefer-software',
          });
          supported = Boolean(swCheck.supported);
        }
      } catch {
        supported = false;
      }
      supportedCodecs.push({ label: c.label, codec: c.codec, supported, hardwareAccelerated: hw });
    }
  } else {
    for (const c of codecCandidates) {
      supportedCodecs.push({ label: c.label, codec: c.codec, supported: false, hardwareAccelerated: false });
    }
  }

  const anyHw = supportedCodecs.some((c) => c.hardwareAccelerated);
  const notes: string[] = [];
  if (!webCodecsAvailable) {
    notes.push('Tarayıcı WebCodecs API desteklemiyor; işlemler CPU/Canvas ile yürütülür.');
  }
  if (!anyHw) {
    notes.push('Donanım encoder hızlandırması algılanamadı — güvenli CPU fallback aktif.');
  }
  notes.push('Doğrudan NVENC / AMD AMF / Intel Quick Sync sürücü yönetimi Windows .NET 10 sürümünde çalışır.');

  return {
    vendor,
    renderer,
    detectedBrand,
    cpuCores,
    deviceMemoryGb,
    webCodecsAvailable,
    supportedCodecs,
    fallbackActive: !anyHw,
    notes,
  };
}
