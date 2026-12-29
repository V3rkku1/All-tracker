// Website only: shows the wishlist alert the PC app sends (site/worker.js push). skipped: caching, so the site is never an old version.
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('push', e => e.waitUntil(registration.showNotification('Wishlist skin in your shop', { body: 'Tap to see your shop and night market.', icon: 'icon.png', tag: 'wish' })));
addEventListener('notificationclick', e => { e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(w => w[0] ? w[0].focus().then(c => c.navigate('/#/shop')) : clients.openWindow('/#/shop'))); });
