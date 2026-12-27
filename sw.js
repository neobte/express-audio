const APP_VERSION = "v1.0";

const CACHE_NAME = `neobte-alfa-pwa-${APP_VERSION}`;  // Progressive Web App

// Recursos o archivos que la app necesita
const ASSETS = [
    "./",
    "./sw.html",
    "./app.js",
    "./sw.js"
];

async function addResourcesToCache(resources) {
    // Abre una caché o la crea si no existe.
    const cache = await caches.open(CACHE_NAME);

    await cache.addAll(resources);
}

async function enableNavigationPreload() {
    if (self.registration.navigationPreload) {
        // Enable navigation preloads!
        await self.registration.navigationPreload.enable();
    }
};

self.addEventListener("install", (event) => {

    // le dice al navegador que no dé por terminada la instalación hasta que termine esta operación.
    event.waitUntil(addResourcesToCache(ASSETS));

});

self.addEventListener("activate", (event) => {

    console.log("Service Worker activated!!!");

    event.waitUntil(enableNavigationPreload());

});

self.addEventListener("fetch", (event) => {

    const request = event.request;

    console.log("🔎 SOLICITUD DETECTADA:");
    console.log("URL:", request.url);
    console.log("MÉTODO:", request.method);
    console.log("DESTINO:", request.destination);
    console.log("MODO:", request.mode);

    if (request.method !== "GET") {
        return;
    }

    if (request.headers.has("Range")) {
        console.log("🎧 Solicitud de audio por fragmentos");
        return;
    }

    event.respondWith(

        (async () => {

            const cachedResponse = await caches.match(request);

            if (cachedResponse) {
                console.log("🎵 Encontrado en caché:", request.url);
                return cachedResponse;
            }

            console.log("🌎 Buscando en Internet:", request.url);

            const response = await fetch(request);

            if (response.ok || response.type === "opaque") {

                const cache = await caches.open(CACHE_NAME);

                await cache.put(request, response.clone());

                console.log("💾 Guardado en caché:", request.url);
            }

            return response;

        })()

    );

});


self.addEventListener("message", (event) => {

    console.log("Mensaje recibido:", event.data);

    if (event.data.type === "SALUDO") {

        const port = event.ports[0];

        port.postMessage({
            type: "RESPUESTA",
            message: "¡Hola, aplicación! Te he escuchado."
        });

    }

});


// // https://github.com/AlatiphA/Alatiphy-beta/blob/main/sw.js
// // https://github.com/mdn/dom-examples/tree/main/service-worker
// // https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
// about:devtools-toolbox?type=worker&id=a830ad89-a10a-4676-b4d7-ad457a3e7260