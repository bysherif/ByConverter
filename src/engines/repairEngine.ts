import { FileInspectionReport } from '../types/byconverter';
import { getExtension } from '../utils/format';

interface SigRule {
  format: string;
  label: string;
  exts: string[];
  match: (bytes: Uint8Array) => boolean;
}

const SIGNATURES: SigRule[] = [
  { format: 'png', label: 'PNG Image (89 50 4E 47)', exts: ['png'], match: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { format: 'jpg', label: 'JPEG Image (FF D8 FF)', exts: ['jpg', 'jpeg'], match: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { format: 'gif', label: 'GIF87a/89a Image', exts: ['gif'], match: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  { format: 'webp', label: 'WebP (RIFF...WEBP)', exts: ['webp'], match: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 },
  { format: 'wav', label: 'WAV Audio (RIFF...WAVE)', exts: ['wav'], match: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x41 && b[10] === 0x56 && b[11] === 0x45 },
  { format: 'avi', label: 'AVI Video (RIFF...AVI)', exts: ['avi'], match: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x41 && b[9] === 0x56 && b[10] === 0x49 },
  { format: 'pdf', label: 'PDF Document (%PDF-)', exts: ['pdf'], match: (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 },
  { format: 'zip', label: 'ZIP / OOXML Archive (PK)', exts: ['zip', 'docx', 'xlsx', 'pptx', 'jar', 'odt'], match: (b) => b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07) },
  { format: '7z', label: '7-Zip Archive (37 7A BC AF)', exts: ['7z'], match: (b) => b[0] === 0x37 && b[1] === 0x7a && b[2] === 0xbc && b[3] === 0xaf },
  { format: 'rar', label: 'RAR Archive (Rar!)', exts: ['rar'], match: (b) => b[0] === 0x52 && b[1] === 0x61 && b[2] === 0x72 && b[3] === 0x21 },
  { format: 'gz', label: 'GZIP Archive (1F 8B)', exts: ['gz', 'tgz'], match: (b) => b[0] === 0x1f && b[1] === 0x8b },
  { format: 'mkv', label: 'MKV / WebM (EBML 1A 45 DF A3)', exts: ['mkv', 'webm'], match: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 },
  { format: 'mp4', label: 'MP4 / MOV (ISO BMFF ftyp)', exts: ['mp4', 'm4v', 'mov', '3gp', 'm4a', 'heic', 'avif'], match: (b) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 },
  { format: 'mp3', label: 'MP3 Audio (ID3 / Frame Sync)', exts: ['mp3'], match: (b) => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  { format: 'flac', label: 'FLAC Audio (fLaC)', exts: ['flac'], match: (b) => b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43 },
  { format: 'ogg', label: 'OGG Container (OggS)', exts: ['ogg', 'ogv', 'opus'], match: (b) => b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53 },
  { format: 'bmp', label: 'BMP Bitmap (42 4D)', exts: ['bmp'], match: (b) => b[0] === 0x42 && b[1] === 0x4d },
  { format: 'exe', label: 'Windows PE Executable (MZ)', exts: ['exe', 'dll', 'msi'], match: (b) => b[0] === 0x4d && b[1] === 0x5a },
];

export async function inspectFileIntegrity(file: File): Promise<FileInspectionReport> {
  const slice = file.slice(0, 64);
  const bytes = new Uint8Array(await slice.arrayBuffer());
  const ext = getExtension(file.name);
  const headerHex = Array.from(bytes.slice(0, 16))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  const isEmpty = file.size === 0;
  const matched = SIGNATURES.find((sig) => bytes.length >= 12 && sig.match(bytes));
  const warnings: string[] = [];
  const findings: FileInspectionReport['findings'] = [];

  findings.push({
    check: 'Dosya boyutu kontrolü / File size',
    passed: !isEmpty,
    detail: isEmpty
      ? 'Dosya 0 bayt; kurtarılabilir veri bulunmuyor.'
      : `${file.size.toLocaleString()} bayt okunabilir veri algılandı.`,
  });

  const isExecutable = matched?.format === 'exe';
  const signatureMatch = matched ? matched.exts.includes(ext) : false;

  findings.push({
    check: 'İkili başlık (Magic Bytes)',
    passed: Boolean(matched),
    detail: matched
      ? matched.label
      : 'Bilinen bir medya/arşiv başlığı eşleşmedi (düz metin veya bozuk başlık olabilir).',
  });

  if (matched) {
    findings.push({
      check: 'Uzantı - İçerik uyumu',
      passed: signatureMatch,
      detail: signatureMatch
        ? `.${ext} uzantısı dosya içeriği ile uyumlu.`
        : `Uyuşmazlık: Dosya .${ext || '(yok)'} uzantılı fakat içeriği ${matched.label}.`,
    });
    if (!signatureMatch) {
      warnings.push(`Uzantı (.${ext}) gerçek içerik (${matched.format.toUpperCase()}) ile eşleşmiyor.`);
    }
  }

  if (isExecutable && !['exe', 'dll', 'msi'].includes(ext)) {
    warnings.push('Güvenlik uyarısı: Gizlenmiş çalıştırılabilir dosya (MZ başlığı) tespit edildi!');
  }

  const allZero = bytes.length > 0 && bytes.every((b) => b === 0);
  if (allZero) {
    warnings.push('Dosyanın ilk 64 baytı tamamen sıfır (0x00) — ciddi veri kaybı veya bozuk başlık.');
  }
  findings.push({
    check: 'İlk blok sıfır (Null) taraması',
    passed: !allZero,
    detail: allZero ? 'Başlık bloğu tamamen boş (0x00).' : 'Başlık baytları veri içeriyor.',
  });

  // Check PDF EOF marker for quick truncation audit
  if (matched?.format === 'pdf' && file.size > 10) {
    const tailBytes = new Uint8Array(await file.slice(Math.max(0, file.size - 1024)).arrayBuffer());
    const tailText = new TextDecoder('latin1').decode(tailBytes);
    const hasEof = tailText.includes('%%EOF');
    findings.push({
      check: 'PDF %%EOF bütünlük sonu',
      passed: hasEof,
      detail: hasEof
        ? 'PDF kapanış işareti (%%EOF) bulundu.'
        : '%%EOF son işareti eksik — dosya yarıda kesilmiş olabilir.',
    });
    if (!hasEof) warnings.push('PDF %%EOF sonlandırıcısı bulunamadı.');
  }

  let recoveryRecommendation =
    'Dosya başlığı sağlam görünüyor. Güvenli kopya için ilgili dönüştürme motoruyla yeniden kaydedebilirsiniz.';
  if (isEmpty || allZero) {
    recoveryRecommendation =
      'Bu dosya kurtarılabilir başlık içermiyor. Onarım garantisi verilemez; yedek kopya kullanılması önerilir.';
  } else if (isExecutable && !['exe', 'dll', 'msi'].includes(ext)) {
    recoveryRecommendation = 'Güvenlik nedeniyle bu dosyayı dönüştürmeyin veya açmayın.';
  } else if (matched && !signatureMatch) {
    recoveryRecommendation = `Dosya uzantısı yanlış olabilir. Orijinali koruyarak bir kopyasının uzantısını .${matched.format} yapıp deneyin.`;
  } else if (matched?.format === 'mp4' || matched?.format === 'mkv' || matched?.format === 'avi') {
    recoveryRecommendation =
      'Derin konteyner remux ve moov atom onarımı için Windows .NET 10 sürümündeki FFmpeg Onarma modülü önerilir.';
  }

  return {
    fileName: file.name,
    size: file.size,
    extension: ext || '—',
    declaredMime: file.type || 'application/octet-stream',
    detectedSignature: matched?.label || 'Bilinmiyor / Unknown',
    detectedFormat: matched?.format.toUpperCase() || 'UNKNOWN',
    headerHex,
    signatureMatch,
    isEmpty,
    isSuspicious: isExecutable && !['exe', 'dll', 'msi'].includes(ext),
    warnings,
    findings,
    recoveryRecommendation,
  };
}
