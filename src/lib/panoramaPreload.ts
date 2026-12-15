const preloadedUrls = new Set<string>();

/**
 * Memuat gambar panorama ke cache browser lebih awal secara non-blocking
 * sehingga perpindahan lokasi di Tur Virtual 360° terasa instan.
 */
export function preloadPanorama(url?: string): void {
  if (typeof window === 'undefined' || !url || preloadedUrls.has(url)) return;
  preloadedUrls.add(url);

  const img = new Image();
  img.decoding = 'async';
  img.src = url;
}

/**
 * Menjadwalkan preload sisa gambar panorama saat browser sedang luang
 * agar tidak merebut bandwidth dari panorama yang sedang aktif dimuat.
 */
export function preloadAllPanoramas(urls: (string | undefined)[]): void {
  if (typeof window === 'undefined') return;
  const targets = urls.filter((u): u is string => Boolean(u) && !preloadedUrls.has(u!));
  if (targets.length === 0) return;

  const run = () => {
    for (const url of targets) {
      preloadPanorama(url);
    }
  };

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    w.requestIdleCallback(run, { timeout: 1500 });
  } else {
    window.setTimeout(run, 350);
  }
}
