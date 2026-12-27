async function registerServiceWorker() {

    if ("serviceWorker" in navigator) {
        try {
            const registration = await navigator.serviceWorker.register("./sw.js");
            console.log(registration);
            if (registration.installing) {
                console.log("Service worker installing");
            } else if (registration.waiting) {
                console.log("Service worker waiting");
            } else if (registration.active) {
                console.log("Service worker active");
            }
            await registration.update();
        } catch (error) {
            console.error(`Registration failed with ${error}`);
        }
    }
}

registerServiceWorker();

const channel = new MessageChannel();

channel.port1.onmessage = (event) => {

    console.log("Respuesta del ayudante:");
    console.log(event.data);

};

navigator.serviceWorker.ready.then(() => {

    navigator.serviceWorker.controller.postMessage(
        {
            type: "SALUDO"
        },

        // Estamos transfiriendo el segundo puerto al Service Worker.
        [channel.port2]
    );

});



navigator.serviceWorker.addEventListener("controllerchange", () => {

    console.log("🎉 ¡Ahora tenemos un Service Worker controlando la página!");

});