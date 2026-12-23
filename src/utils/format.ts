import { MediaCategory } from '../types/byconverter';

export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = Math.max(0, decimals);
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : dm)} ${sizes[i]}`;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0.0s';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)} s`;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

export function formatMediaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) {
    return `${hrs}:${(mins % 60).toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx <= 0) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

export function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx <= 0) return fileName;
  return fileName.slice(0, idx);
}

export function buildOutputFileName(
  originalName: string,
  newExtension: string,
  suffix = '_byc'
): string {
  const base = stripExtension(originalName).replace(/[<>:"/\\|?*]/g, '_');
  const cleanExt = newExtension.replace(/^\./, '').toLowerCase();
  const safeSuffix = suffix.replace(/[<>:"/\\|?*]/g, '');
  return `${base}${safeSuffix}.${cleanExt}`;
}

export function detectCategory(file: File): MediaCategory {
  const ext = getExtension(file.name);
  const type = (file.type || '').toLowerCase();

  if (
    type.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif', 'tiff', 'tif', 'ico', 'heic', 'heif', 'avif'].includes(ext)
  ) {
    return 'image';
  }
  if (
    type.startsWith('video/') ||
    ['mp4', 'mkv', 'avi', 'mov', 'wmv', 'webm', 'flv', 'mpeg', 'mpg', '3gp', 'ts', 'm4v', 'ogv'].includes(ext)
  ) {
    return 'video';
  }
  if (
    type.startsWith('audio/') ||
    ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'wma', 'opus', 'aiff', 'ac3'].includes(ext)
  ) {
    return 'audio';
  }
  if (
    type === 'application/pdf' ||
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    type === 'application/msword' ||
    ['pdf', 'docx', 'doc'].includes(ext)
  ) {
    return 'pdf';
  }
  if (['zip', '7z', 'tar', 'gz', 'rar', 'tgz'].includes(ext)) {
    return 'archive';
  }
  if (type.startsWith('text/') || ['txt', 'md', 'html', 'htm', 'csv', 'json'].includes(ext)) {
    return 'text';
  }
  return 'unknown';
}

export function triggerDownload(blob: Blob, fileName: string): string {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return url;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `byc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function percentSaved(sourceSize: number, outputSize: number): string {
  if (!sourceSize || sourceSize <= 0) return '0%';
  const diff = sourceSize - outputSize;
  const pct = (diff / sourceSize) * 100;
  if (pct >= 0) return `-${pct.toFixed(1)}%`;
  return `+${Math.abs(pct).toFixed(1)}%`;
}
