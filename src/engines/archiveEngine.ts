import JSZip from 'jszip';

export interface ArchiveEntryInfo {
  path: string;
  safePath: string;
  isDir: boolean;
  suspicious: boolean;
  size: number;
  compressedSize: number;
}

/**
 * Protects against Zip Slip (path traversal) attacks such as ../../etc/passwd or drive roots.
 */
export function sanitizeArchivePath(rawPath: string): { safePath: string; suspicious: boolean } {
  const normalized = rawPath.replace(/\\/g, '/');
  const hasTraversal =
    normalized.includes('../') ||
    normalized.startsWith('/') ||
    /^[a-zA-Z]:/.test(normalized) ||
    normalized.includes('\0');

  const safeParts = normalized
    .split('/')
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && p !== '.' && p !== '..')
    .map((p) => p.replace(/[<>:"|?*]/g, '_'));

  return {
    safePath: safeParts.join('/') || 'unnamed_file',
    suspicious: hasTraversal,
  };
}

export async function createZipArchive(
  files: File[],
  level = 6,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  if (files.length === 0) throw new Error('Arşiv oluşturmak için en az bir dosya ekleyin.');
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const file of files) {
    let targetName = file.name.replace(/[<>:"/\\|?*]/g, '_');
    const count = usedNames.get(targetName) || 0;
    if (count > 0) {
      const dot = targetName.lastIndexOf('.');
      if (dot > 0) {
        targetName = `${targetName.slice(0, dot)}_${count}${targetName.slice(dot)}`;
      } else {
        targetName = `${targetName}_${count}`;
      }
    }
    usedNames.set(file.name, count + 1);
    zip.file(targetName, await file.arrayBuffer());
  }

  return zip.generateAsync(
    {
      type: 'blob',
      compression: level === 0 ? 'STORE' : 'DEFLATE',
      compressionOptions: { level: Math.max(1, Math.min(9, level || 1)) },
    },
    (meta) => onProgress?.(meta.percent)
  );
}

export async function inspectZipArchive(file: File): Promise<ArchiveEntryInfo[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entries: ArchiveEntryInfo[] = [];
  zip.forEach((relativePath, entry) => {
    const { safePath, suspicious } = sanitizeArchivePath(relativePath);
    const data = entry as unknown as {
      _data?: { uncompressedSize?: number; compressedSize?: number };
    };
    entries.push({
      path: relativePath,
      safePath,
      isDir: entry.dir,
      suspicious,
      size: data._data?.uncompressedSize ?? 0,
      compressedSize: data._data?.compressedSize ?? 0,
    });
  });
  return entries.sort((a, b) => a.path.localeCompare(b.path));
}

export async function extractSingleZipEntry(file: File, entryPath: string): Promise<{ blob: Blob; safeName: string }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entry = zip.file(entryPath);
  if (!entry) throw new Error('Dosya arşiv içinde bulunamadı.');
  const { safePath } = sanitizeArchivePath(entryPath);
  const safeName = safePath.split('/').pop() || 'dosya';
  const blob = await entry.async('blob');
  return { blob, safeName };
}

export async function extractCleanZip(file: File): Promise<{ blob: Blob; skipped: number; extracted: number }> {
  const srcZip = await JSZip.loadAsync(await file.arrayBuffer());
  const outZip = new JSZip();
  let skipped = 0;
  let extracted = 0;

  const jobs: Array<Promise<void>> = [];
  srcZip.forEach((relativePath, entry) => {
    if (entry.dir) return;
    const { safePath, suspicious } = sanitizeArchivePath(relativePath);
    if (suspicious) {
      skipped++;
      return;
    }
    extracted++;
    jobs.push(
      entry.async('uint8array').then((content) => {
        outZip.file(safePath, content);
      })
    );
  });

  await Promise.all(jobs);
  const blob = await outZip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { blob, skipped, extracted };
}
