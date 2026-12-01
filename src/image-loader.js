(function () {
  'use strict';
  const cache = new Map();
  const timeoutMs = 20000;

  function requestImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const timer = setTimeout(() => finish(new Error('图片请求超时')), timeoutMs);

      function finish(error) {
        clearTimeout(timer);
        image.onload = image.onerror = null;
        if (error) {
          image.removeAttribute('src');
          reject(error);
        } else {
          resolve(image);
        }
      }

      image.onload = () => finish();
      image.onerror = () => finish(new Error('图片读取失败'));
      image.src = url;
    });
  }

  function load(original, optimized) {
    if (cache.has(original)) return cache.get(original);
    const request = (optimized ? requestImage(optimized).catch(() => requestImage(original)) : requestImage(original))
      .catch(error => {
        cache.delete(original);
        throw new Error(original + '（' + error.message + '）');
      });
    cache.set(original, request);
    return request;
  }

  function gameImage(name, base = 'assets/') {
    const art = window.YuCharacterArt;
    const revision = art?.image.endsWith('/' + name) ? '?v=' + art.revision : '';
    const source = base + name;
    const optimized = base + 'web/' + name.replace(/\.png$/, '.webp');
    return revision ? load(source + revision, optimized + revision) : load(source, optimized);
  }

  window.YuImages = { load, gameImage };
})();
