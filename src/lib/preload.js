export async function preloadAssets(urls, onProgress) {
  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  const total = uniqueUrls.length;

  if (total === 0) {
    onProgress?.(1);
    return;
  }

  let completed = 0;

  const loadOne = (url) =>
    new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';

      const finish = () => {
        completed += 1;
        onProgress?.(completed / total);
        resolve();
      };

      img.onload = async () => {
        try {
          if (typeof img.decode === 'function') {
            await img.decode();
          }
        } catch {
          // Ignore decode errors on already-loaded images
        }
        finish();
      };

      img.onerror = () => {
        console.error(`Failed to load asset: ${url}`);
        finish();
      };
      img.src = url;
    });

  await Promise.all(uniqueUrls.map(loadOne));
}
