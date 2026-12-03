
'use strict';

/* =========================================
   WattWise - Progressive Web App
   ========================================= */

const CACHE_PREFIX = 'wattwise-cache-';
const CACHE_VERSION = 'v1';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

const BASE_URL = new URL('./', self.registration.scope);

const APP_FILES = [
  new URL('./', BASE_URL).href,
  new URL('index.html', BASE_URL).href,
  new URL('manifest.json', BASE_URL).href
];

const OPTIONAL_FILES = [
  new URL('icon-192.png', BASE_URL).href,
  new URL('icon-512.png', BASE_URL).href
];

/* =========================================
   نصب و ذخیره فایل‌های اصلی
   ========================================= */

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // فایل‌های ضروری برنامه
      await cache.addAll(APP_FILES);

      // آیکون‌ها در صورت وجود ذخیره می‌شوند.
      for (const file of OPTIONAL_FILES) {
        try {
          await cache.add(file);
        } catch (error) {
          console.warn('Optional file not cached:', file);
        }
      }

      await self.skipWaiting();
    })()
  );
});

/* =========================================
   فعال‌سازی و حذف Cache نسخه‌های قدیمی
   ========================================= */

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames.map(name => {
          if (
            name.startsWith(CACHE_PREFIX) &&
            name !== CACHE_NAME
          ) {
            return caches.delete(name);
          }
        })
      );

      await self.clients.claim();
    })()
  );
});

/* =========================================
   مدیریت درخواست‌ها و حالت آفلاین
   ========================================= */

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const requestURL = new URL(request.url);

  // فقط درخواست‌های همان دامنه
  if (requestURL.origin !== self.location.origin) return;

  // صفحات HTML: ابتدا اینترنت، سپس نسخه ذخیره‌شده
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;
        } catch (error) {
          const cachedPage = await caches.match(request);

          if (cachedPage) return cachedPage;

          const fallbackPage = await caches.match(
            new URL('index.html', BASE_URL).href
          );

          if (fallbackPage) return fallbackPage;

          return new Response(
            'برنامه وات‌وایز در حال حاضر آفلاین است.',
            {
              status: 503,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );
        }
      })()
    );

    return;
  }

  // سایر فایل‌های محلی: ابتدا Cache
  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request);

      if (cachedResponse) return cachedResponse;

      try {
        const response = await fetch(request);

        if (response.ok && response.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);

          await cache.put(
            request,
            response.clone()
          );
        }

        return response;
      } catch (error) {
        return new Response('', {
          status: 503,
          statusText: 'Offline'
        });
      }
    })()
  );
});
