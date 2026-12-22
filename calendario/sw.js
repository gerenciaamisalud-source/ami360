// Calendario 2027 · AMI SALUD IPS — guarda la página para abrir sin internet.
// Las fechas de especialistas NO se guardan aquí: la página las pide en vivo y guarda la última copia en el celular.
const V = 'cal2027-v3', BASE = ['./', 'index.html', 'manifest.webmanifest', 'ami-icono-192.png', 'ami-icono-512.png', 'ami-icono-maskable-512.png', 'ami-apple-180.png', 'logo_ami.png', 'festivos2027.ics', 'portadas/portada-2027.webp',
  ...Array.from({ length: 12 }, (_, i) => 'portadas/mes-' + String(i + 1).padStart(2, '0') + '.webp')];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(BASE))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('cal2027-') && x !== V).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase y WhatsApp van directo
  // red primero (para tener siempre lo último) y, si no hay internet, lo guardado
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
