// Helpp na Web: service worker mínimo, só para o navegador oferecer "Instalar app".
// Não guarda nada em cache (os dados já ficam no IndexedDB pelo próprio app),
// então uma versão nova do site chega sempre na hora.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
