import { DesignOrder, DesignOrderKind, DigitalDeliveryRecord } from '../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 160) return false;
  return EMAIL_RE.test(cleaned);
}

export function isDigitalInstantKind(kind: DesignOrderKind): boolean {
  return kind === 'jual_desain' || kind === 'jual_ebook' || kind === 'jual_video';
}

export function slugifyFileName(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'produk-digital-kamojek';
}

export function formatBytesLabel(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

export interface ValidatedUploadResult {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl?: string;
  previewObjectUrl?: string;
  storedInline: boolean;
}

export function validateAndReadUploadFile(
  file: File,
  opts: {
    allowedMimes: string[];
    allowedExtensions: string[];
    maxBytes: number;
    inlineMaxBytes: number;
  }
): Promise<ValidatedUploadResult> {
  return new Promise((resolve, reject) => {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const mimeOk =
      opts.allowedMimes.length === 0 ||
      opts.allowedMimes.some((m) =>
        m.endsWith('/*') ? file.type.startsWith(m.slice(0, -1)) : file.type === m
      );
    const extOk = opts.allowedExtensions.length === 0 || opts.allowedExtensions.includes(ext);

    if (!mimeOk && !extOk) {
      reject(
        new Error(
          `Format file "${file.name}" tidak didukung. Gunakan: ${opts.allowedExtensions.join(', ').toUpperCase()}.`
        )
      );
      return;
    }

    if (file.size > opts.maxBytes) {
      reject(
        new Error(
          `Ukuran file terlalu besar (${formatBytesLabel(file.size)}). Maksimal ${formatBytesLabel(opts.maxBytes)}.`
        )
      );
      return;
    }

    const previewObjectUrl =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : undefined;

    if (file.size > opts.inlineMaxBytes) {
      resolve({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        previewObjectUrl,
        storedInline: false,
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
        previewObjectUrl,
        storedInline: true,
      });
    };
    reader.onerror = () => {
      reject(new Error(`Gagal membaca file "${file.name}". Coba pilih file lain.`));
    };
    reader.readAsDataURL(file);
  });
}

export function buildSimulatedFileMeta(params: {
  kind: DesignOrderKind;
  title: string;
  formats?: string[];
  pageCount?: number;
  duration?: string;
  customFileName?: string;
  customMime?: string;
  customSizeBytes?: number;
}): { fileName: string; formatLabel: string; fileSizeLabel: string } {
  const formatLabel = params.formats?.length
    ? params.formats.join(' / ')
    : params.kind === 'jual_ebook'
      ? 'PDF / EPUB'
      : params.kind === 'jual_video'
        ? 'MP4 1080p'
        : 'PNG / SVG / AI';

  if (params.customFileName?.trim()) {
    const sizeText = params.customSizeBytes
      ? `${formatBytesLabel(params.customSizeBytes)} (Simulasi)`
      : 'File siap kirim (Simulasi)';
    return {
      fileName: params.customFileName.trim(),
      formatLabel: params.customMime ? `${formatLabel}` : formatLabel,
      fileSizeLabel: sizeText,
    };
  }

  const base = slugifyFileName(params.title);
  if (params.kind === 'jual_ebook') {
    const pages = params.pageCount || 48;
    const estMb = Math.max(1.8, Math.round(pages * 0.14 * 10) / 10);
    return {
      fileName: `${base}.pdf`,
      formatLabel,
      fileSizeLabel: `${String(estMb).replace('.', ',')} MB (Simulasi)`,
    };
  }
  if (params.kind === 'jual_video') {
    return {
      fileName: `${base}.mp4`,
      formatLabel,
      fileSizeLabel: params.duration ? `18,6 MB · ${params.duration} (Simulasi)` : '18,6 MB (Simulasi)',
    };
  }
  return {
    fileName: `${base}-paket-desain.zip`,
    formatLabel,
    fileSizeLabel: '6,4 MB (Simulasi)',
  };
}

export function buildDeliveredDigitalRecord(params: {
  kind: DesignOrderKind;
  title: string;
  recipientEmail: string;
  formats?: string[];
  pageCount?: number;
  duration?: string;
  providerMode?: 'simulasi_lokal' | 'backend_simulasi';
  deliveredAt?: string;
  customFileName?: string;
  customMime?: string;
  customSizeBytes?: number;
  customDataUrl?: string;
}): DigitalDeliveryRecord {
  const meta = buildSimulatedFileMeta({
    kind: params.kind,
    title: params.title,
    formats: params.formats,
    pageCount: params.pageCount,
    duration: params.duration,
    customFileName: params.customFileName,
    customMime: params.customMime,
    customSizeBytes: params.customSizeBytes,
  });

  return {
    recipientEmail: params.recipientEmail.trim().toLowerCase(),
    fileName: meta.fileName,
    formatLabel: meta.formatLabel,
    fileSizeLabel: meta.fileSizeLabel,
    status: 'terkirim_simulasi',
    deliveredAt: params.deliveredAt || new Date().toISOString(),
    providerMode: params.providerMode || 'simulasi_lokal',
    downloadCount: 0,
    ...(params.customDataUrl ? { deliveryAssetDataUrl: params.customDataUrl } : {}),
    note: 'Mode Simulasi: pengiriman email & QRIS masih disimulasikan di aplikasi sampai backend email dan payment gateway aktif.',
    isSample: true,
  };
}

export function buildPendingDigitalRecord(params: {
  kind: DesignOrderKind;
  title: string;
  recipientEmail: string;
  formats?: string[];
  pageCount?: number;
  duration?: string;
  customFileName?: string;
  customMime?: string;
  customSizeBytes?: number;
  customDataUrl?: string;
}): DigitalDeliveryRecord {
  const meta = buildSimulatedFileMeta({
    kind: params.kind,
    title: params.title,
    formats: params.formats,
    pageCount: params.pageCount,
    duration: params.duration,
    customFileName: params.customFileName,
    customMime: params.customMime,
    customSizeBytes: params.customSizeBytes,
  });

  return {
    recipientEmail: params.recipientEmail.trim().toLowerCase(),
    fileName: meta.fileName,
    formatLabel: meta.formatLabel,
    fileSizeLabel: meta.fileSizeLabel,
    status: 'menunggu_bayar',
    providerMode: 'simulasi_lokal',
    downloadCount: 0,
    ...(params.customDataUrl ? { deliveryAssetDataUrl: params.customDataUrl } : {}),
    note: 'Menunggu pembayaran selesai untuk pengiriman file simulasi ke email pembeli.',
    isSample: true,
  };
}

export function triggerSimulatedFileDownload(order: DesignOrder): { downloadedName: string } {
  const fileName =
    order.digitalDelivery?.fileName ||
    buildSimulatedFileMeta({
      kind: order.kind,
      title: order.title,
      formats: order.formats,
      pageCount: order.pageCount,
      duration: order.duration,
    }).fileName;

  if (
    order.digitalDelivery?.deliveryAssetDataUrl &&
    typeof window !== 'undefined' &&
    typeof document !== 'undefined'
  ) {
    const a = document.createElement('a');
    a.href = order.digitalDelivery.deliveryAssetDataUrl;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      document.body.removeChild(a);
    }, 500);
    return { downloadedName: fileName };
  }

  const baseSlug = slugifyFileName(order.title);
  const downloadedName = `SIMULASI-KAMOJEK-${baseSlug}.txt`;

  const lines = [
    '============================================================',
    'KAMOJEK DIGITAL — BUKTI UNDUH & PENGIRIMAN SIMULASI',
    '============================================================',
    'PERHATIAN: File ini adalah contoh unduhan SIMULASI LOKAL.',
    'Email & pembayaran QRIS belum terhubung ke layanan SMTP / payment gateway nyata.',
    '',
    `Kode Pesanan      : ${order.id}`,
    `Produk Digital    : ${order.title}`,
    `Kategori          : ${order.categoryLabel}`,
    `Nama File Target  : ${fileName}`,
    `Format Contoh     : ${order.digitalDelivery?.formatLabel || order.formats?.join(' / ') || '-'}`,
    `Email Pembeli     : ${order.digitalDelivery?.recipientEmail || order.buyerEmail || '-'}`,
    `Status Pembayaran : ${order.paymentStatus === 'paid_simulasi' ? 'QRIS Lunas (Simulasi)' : 'Simulasi'}`,
    `Waktu Kirim       : ${order.digitalDelivery?.deliveredAt || order.createdAt}`,
    '',
    'Ringkasan Paket Simulasi:',
    `- Judul   : ${order.title}`,
    `- Catatan : ${order.notes || 'Tidak ada catatan tambahan'}`,
    `- Status  : File siap diunduh secara simulasi setelah pembayaran QRIS berhasil.`,
    '============================================================',
  ].join('\n');

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadedName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  return { downloadedName };
}
