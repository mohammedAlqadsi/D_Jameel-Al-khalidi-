const CACHE_NAME = 'clinic-app-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/style.css',
  '/archive-styles.css',
  '/script.js',
  '/db-manager.js',
  '/init-system.js',
  '/data.json',
  '/systemData.json',
  '/manifest.json',
  // صور محلية - تخزينها للعمل بدون انترنت
  '/cli.jpg',
  '/clinic.jpg',
  '/jameel.jpg'
];

// تثبيت الـ Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('تم فتح الـ Cache');
        return cache.addAll(urlsToCache);
      })
      .then(() => self.skipWaiting())
  );
});

// تفعيل الـ Service Worker
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('حذف الـ Cache القديم:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// اعتراض الطلبات والرد من الـ Cache
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        if (response) {
          return response;
        }

        return fetch(event.request)
          .then((response) => {
            // عدم التخزين للطلبات غير الناجحة
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          });
      })
      .catch(() => {
        // عودة صفحة خطأ عند عدم توفر اتصال
        return new Response('عذراً، البيانات غير متاحة. تأكد من الاتصال بالانترنت أو حاول لاحقاً.', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: new Headers({
            'Content-Type': 'text/plain; charset=utf-8'
          })
        });
      })
  );
});
