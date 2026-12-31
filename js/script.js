"use strict";

const d = document;

/**
 * Referencias cacheadas
 */

// Información acerca del track
const nowPlayingHeading = d.querySelector(".now-playing-heading");
nowPlayingHeading.textContent = "Nada esta sonando";
const nowPlayingTitle = d.querySelector(".now-playing-title");
const nowPlayingArtist = d.querySelector(".now-playing-artist");

// Información acerca del tiempo del track
const audioCurrentTime = d.getElementById("audio-current-time");
const audioProgressSlider = d.getElementById("audio-progress-slider");
const audioDuration = d.getElementById("audio-duration");

// Controles
const shuffleBtn = d.getElementById("shuffle-btn");
const shuffleIconCircle = shuffleBtn.querySelector("circle");

const backwardBtn = d.getElementById("backward-btn");

const playPauseBtn = d.getElementById("play-pause-btn");
const playIcon = d.getElementById("play-icon");
const pauseIcon = d.getElementById("pause-icon");

const forwardBtn = d.getElementById("forward-btn");

const repeatBtn = d.getElementById("repeat-btn");
const repeatIcon = d.getElementById("repeat-icon");
const repeatIndicator = d.getElementById("repeat-indicator");
const repeat1Icon = d.getElementById("repeat-1-icon");

// Información de X número de track de Y número total de tracks
const currentTrackNumber = d.getElementById("current-track-number");
const totalTrackCount = d.getElementById("total-track-count");

// Menu more options
const menuBtn = document.getElementById("menu-button");
const menu = document.getElementById("menu");

// const menuDownloadBtn = document.getElementById("menu-download-btn");
// const menuShareBtn = document.getElementById("menu-share-btn");

// Información acerca del volumen
const volumeBtn = d.getElementById("volume-btn");
const volumeIcon = d.getElementById("volume-icon");
const volumeSlashIcon = d.getElementById("volume-slash-icon");

const volumeSlider = d.getElementById("volume-slider");
const volumeValue = d.getElementById("volume-value");

// Playlist de tracks
const playlistTracks = d.getElementById("playlist-tracks");

// Imagen de barras de equalizador
const equalizerBars = d.createElement('img');
equalizerBars.src = './images/bars.svg';
equalizerBars.alt = '';
equalizerBars.classList.add('equalizer-bars');

// Botón de descarga de audio
const audioDownloadBtn = d.createElement("a");
audioDownloadBtn.classList.add("btn", "download-audio", "btn-medium");
audioDownloadBtn.title = "Descargar";
audioDownloadBtn.target = "_blank";
audioDownloadBtn.download = "";

const downloadIcon = d.createElement("img");
downloadIcon.src = "./images/download.svg";
downloadIcon.alt = '';

audioDownloadBtn.appendChild(downloadIcon);

audioDownloadBtn.addEventListener("click", (event) => {
    event.stopPropagation();
});

// Listas de reproducción
const playlists = d.querySelector(".playlists");
const playlistNames = ["My playlist", "Rock", "Salsa romántica", "Música cristiana"];

for (let index = 0; index < playlistNames.length; index++) {
    const name = playlistNames[index];

    const button = d.createElement("button");
    button.classList.add("playlist-btn", "button");
    button.dataset.playlist = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, "_");
    button.textContent = (name === "My playlist") ? "Julify" : name;

    playlists.appendChild(button);
}

// Objeto audio https://html.spec.whatwg.org/multipage/media.html#the-audio-element
const audioElement = new Audio();

// Umbral de tiempo para repetir un track cuando se hace clic en el botón backward
const PREVIOUS_TRACK_THRESHOLD = 3;

// Volumen por defecto
const DEFAULT_VOLUME = 67;

// Volumen por defecto a restaurar cuando el slider sea 0
const RESTORE_DEFAULT_VOLUME = 50;

// REQUEST URI
const BASE_URL = "https://neobte.github.io/audio-repo/playlists/";

const PLAYER_STATE = {
    IDLE: "idle",
    READY: "ready",
    PLAYING: "playing",
    PAUSED: "paused"
};

// Player state
const playerState = {
    selectedTrackIndex: 32,
    isPlaying: false,
    isShuffle: false,
    tracksMap: new Map(),
    trackIndexMap: new Map(),
    originalPlaylist: [],
    playbackQueue: [],
    previousVolume: DEFAULT_VOLUME,
    mutedFromSlider: false,
    repeatMode: "none", // "none" | "all" | "one"
    status: PLAYER_STATE.IDLE,
}

// Modos de repetición
const repeatModes = {
    none: {
        next: "all",
        title: "Repetir playlist"
    },
    all: {
        next: "one",
        title: "Repetir canción indefinidamente"
    },
    one: {
        next: "none",
        title: "Desactivar la repetición indefinida"
    }
}

let currentTrackElement = null;
let playlistName = null;
let currentPlaylist = null;

// Evento que carga el contenido de la página
d.addEventListener("DOMContentLoaded", () => {

    init();

});

// Menu
menuBtn.addEventListener("click", (e) => {
    menu.style.display = "flex";
    e.stopPropagation();
});

// menuDownloadBtn.addEventListener("click", () => {
//     menu.style.display = "none";
// });

// menuShareBtn.addEventListener("click", () => {
//     menu.style.display = "none";
// });

window.addEventListener("click", ({ target }) => {
    if (!target.matches('#menu-button')) {
        menu.style.display = "none";
    }
});

// Función que inicia toda la aplicación
function init() {

    // Actualiza valores iniciales de volumen al inicio de la app
    initializeVolume();

    playerState.status = PLAYER_STATE.IDLE;

    syncPlayerUI();

    // Delegación de eventos en la lista de playlists para seleccionar una playlist
    bindPlaylistOptionsEvents();

    // Delegación de eventos en la playlist de tracks para seleccionar un track
    bindPlaylistTracksEvents();
}

/**
 * Eventos de controles
 */

// Evento click del botón play/pause
playPauseBtn.addEventListener("click", () => {

    if (!playerState.isPlaying) {
        playTrack();
    } else {
        pauseTrack();
    }
});

// Evento click del botón shuffle
shuffleBtn.addEventListener("click", () => {

    if (!Array.isArray(playerState.playbackQueue) || !playerState.playbackQueue.length) {
        return;
    }

    playerState.isShuffle = !playerState.isShuffle;

    if (playerState.isShuffle) {
        enableShuffle();
    } else {
        disableShuffle();
    }

    updateShuffleButtonUI();

    syncPlayerUI();
});

// Evento click del botón backward
backwardBtn.addEventListener("click", () => {

    const shouldRestartTrack = audioElement.currentTime > PREVIOUS_TRACK_THRESHOLD;

    if (shouldRestartTrack) {
        audioElement.currentTime = 0;
        return;
    }

    // Seteamos el índice del track anterior
    setPreviousTrackIndex();

    handleTrackChange();
});

// Evento click del botón forward
forwardBtn.addEventListener("click", () => {

    // Seteamos el índice del siguiente track
    setNextTrackIndex();

    handleTrackChange();
});

// Evento click del botón repetir
repeatBtn.addEventListener("click", () => {

    // Seteamos el modo de repetición
    playerState.repeatMode = repeatModes[playerState.repeatMode].next;

    updateRepeatButtonUI();
});

/**
 * Eventos del objeto audio
 */

audioElement.addEventListener("ended", handleTrackEnded);

// Evento play. playback state
audioElement.addEventListener("play", () => {

    playerState.isPlaying = true;

    updatePlayPauseBtnUI();

    // Update currentTrackElement
    currentTrackElement.classList.add("is-playing");
    attachBarsImage(currentTrackElement);

    nowPlayingHeading.textContent = "Estas escuchando";
});

// Evento pause
audioElement.addEventListener("pause", () => {

    playerState.isPlaying = false;

    updatePlayPauseBtnUI();

    currentTrackElement.classList.remove("is-playing");
    removeBarsImage(currentTrackElement);

    nowPlayingHeading.textContent = "En pausa";
});

// Evento loadedmetadata
audioElement.addEventListener("loadedmetadata", () => {

    if (!Number.isFinite(audioElement.duration)) return;

    audioProgressSlider.max = audioElement.duration;

    // UI
    audioDuration.textContent = formatDuration(audioElement.duration);
});

// Evento timeupdate
audioElement.addEventListener("timeupdate", () => {

    if (!Number.isFinite(audioElement.currentTime)) return;

    audioProgressSlider.value = audioElement.currentTime;

    // UI
    audioCurrentTime.textContent = formatDuration(audioElement.currentTime);
});

// Evento input del Slider de tiempo
audioProgressSlider.addEventListener("input", () => {

    audioElement.currentTime = Number(audioProgressSlider.value);
});

// Evento input del Slider de volumen
volumeSlider.addEventListener("input", () => {

    const volume = Number(volumeSlider.value);

    setVolume(volume);

    playerState.mutedFromSlider = volume === 0;
});

//  Evento click del botón de volumen
volumeBtn.addEventListener("click", () => {

    const currentVolume = Number(volumeSlider.value);

    if (currentVolume > 0) {

        setVolume(0);

    } else {

        const volumeToRestore = playerState.mutedFromSlider ? RESTORE_DEFAULT_VOLUME : playerState.previousVolume;

        setVolume(volumeToRestore);
    }
});

/**
 * 
 * UI
 */
function updateSelectedTrackUI(track) {

    // Si existe el elemento previamente, le quitamos las clases correspondientes
    if (currentTrackElement) {
        currentTrackElement.classList.remove("is-selected", "is-playing");

        // removeDownloadButton(currentTrackElement);
    }

    // Obtenemos el list item de la playlist de tracks
    const trackElement = playlistTracks.querySelector(`li[data-track-id="${track.id}"]`);

    // Agregamos la clase "is-selected"
    trackElement.classList.add("is-selected");

    // Asignamos la referencia a la variable currentTrackElement
    currentTrackElement = trackElement;

    // Nos desplazamos hasta ese elemento
    scrollIfNecessary(trackElement);

    // Adjuntamos el icono de descargar
    attachDownloadButton(currentTrackElement);
}

// UI, botón volumen
function updateVolumeButtonUI(volume) {

    const isMuted = volume === 0;

    volumeBtn.title = isMuted ? "Activar sonido" : "Silenciar";

    volumeIcon.classList.toggle("d-none", isMuted);
    volumeSlashIcon.classList.toggle("d-none", !isMuted);
}

// UI, Track info
function updateTrackInfoUI(track) {

    nowPlayingTitle.textContent = track.title;
    nowPlayingArtist.textContent = track.artist;
}

// UI, X número de track de Y número total de tracks
function updateTrackCounterUI(track) {

    const originalIndex = playerState.trackIndexMap.get(track.id);

    currentTrackNumber.textContent = playerState.originalPlaylist.length > 0 ? originalIndex + 1 : 0;

    // La longitud siempre será la misma
    totalTrackCount.textContent = playerState.originalPlaylist.length;
}

// UI, de valores de tiempo
function updateCurrentTimeValues() {

    audioCurrentTime.textContent = "0:00"; // Cambia su valor en el evento timeupdate del objeto audio

    audioProgressSlider.value = "0"; // Cambia su valor en el evento timeupdate del objeto audio

    audioProgressSlider.max = "0"; // Cambia su valor en el evento loadedmetadata del objeto audio

    audioDuration.textContent = "0:00"; // Cambia su valor en el evento loadedmetadata del objeto audio
}

// UI, de título de la página que mostrará el título y artista del track
function updateDocumentTitle(track) {

    if (!track) {
        document.title = "Express Audio";
        return;
    }

    document.title = `${track.title} - ${track.artist}`;
}

// UI, de botón aleatorio
function updateShuffleButtonUI() {

    shuffleBtn.classList.toggle("active", playerState.isShuffle);

    shuffleBtn.title = playerState.isShuffle
        ? "Desactivar reproducción aleatoria"
        : "Activar reproducción aleatoria";

    shuffleIconCircle.classList.toggle("d-none");
}

// UI, de botón play/pause
function updatePlayPauseBtnUI() {

    const isPlaying = playerState.isPlaying;

    playIcon.classList.toggle("d-none", isPlaying);

    pauseIcon.classList.toggle("d-none", !isPlaying);

    playPauseBtn.classList.toggle("is-playing", isPlaying);

    playPauseBtn.title = isPlaying ? "Pausar" : "Reproducir";

    playPauseBtn.setAttribute("aria-label", playPauseBtn.title);
}

//  UI, de botón repeat
function updateRepeatButtonUI() {

    const repeatMode = playerState.repeatMode;

    repeatBtn.classList.remove(`active`);

    repeatBtn.title = repeatModes[repeatMode].title;

    switch (repeatMode) {

        case "none":
            repeat1Icon.classList.add("d-none"); // Ocultamos el icono de repeat-1-icon
            repeatIcon.classList.remove("d-none"); // Mostramos el icono de repeat icon
            break;

        case "all":
            repeatIndicator.classList.remove("d-none"); // Mostramos el circulo dentro del icono svg
            repeatBtn.classList.add("active");
            break;

        case "one":
            repeat1Icon.classList.remove("d-none"); // Mostramos el icono repeat-1-icon
            repeatBtn.classList.add("active");
            repeatIndicator.classList.add("d-none"); // Ocultamos el circulo dentro del icono svg
            repeatIcon.classList.add("d-none"); // Ocultamos el icono de repeat icon
            break;
    }
}

/**
 * Funciones
 */
function syncPlayerUI() {

    const player = d.querySelector(".player");

    const isReady = playerState.status !== PLAYER_STATE.IDLE;

    player.classList.toggle("is-idle", !isReady);
    player.classList.toggle("is-ready", isReady);

    d.querySelectorAll(".controls .btn").forEach(btn => {
        btn.disabled = !isReady;
    });

    audioProgressSlider.disabled = !isReady;

}

function bindPlaylistOptionsEvents() {

    playlists.addEventListener("click", ({ target }) => {

        const playlist = target.closest(".playlist-btn");

        if (!playlist) return;

        if (playlist === currentPlaylist) {
            return;
        }

        if (currentPlaylist && currentPlaylist !== playlist) {
            // currentPlaylist.setAttribute("aria-pressed", "false");
            currentPlaylist.classList.remove("active");
        }

        // Asignamos la referencia a la variable currentPlaylist
        currentPlaylist = playlist;

        // playlist.setAttribute("aria-pressed", "true");
        playlist.classList.add("active");

        playlistName = playlist.dataset.playlist;

        const request_url = BASE_URL + playlistName + "/playlist.json";

        // Petición de los datos al servidor
        sendFetchHttpRequest(request_url, handleLoadPlaylist);

    });
}

function handleLoadPlaylist(response) {

    setPlaylistState(response);

    updatePlayPauseBtnUI();

    // Actualiza valores iniciales de tiempo al inicio de la app
    updateCurrentTimeValues();

    // Renderizamos la playlist de tracks
    renderPlaylistTracks();

    // Despues de renderizar la playlist verificamos el shuffle
    if (playerState.isShuffle) {
        enableShuffle();
    }

    // Mostramos en consola información de la playlist
    getPlaylistStats(playerState.playbackQueue);

    // Obtenemos el track y lo cargamos
    loadSelectedTrack();

    // Cambiamos el estado del heading now playing, de nada esta sonando a "En pausa"
    nowPlayingHeading.textContent = "En pausa";
}

function setPlaylistState(response) {

    // playerState.originalPlaylist = response.tracks.items.slice(0, 5);
    playerState.originalPlaylist = response.tracks;

    // Creamos un Mapper para ubicar los tracks más rapidamente por su ID
    playerState.tracksMap = new Map(playerState.originalPlaylist.map(track => [track.id, track]));

    // Creamos un Mapper para ubicar el índice del track más rapidamente por su ID
    playerState.trackIndexMap = new Map(playerState.originalPlaylist.map((track, index) => [track.id, index]));

    playerState.playbackQueue = [...playerState.originalPlaylist];

    // Obtenemos un selectedTrackIndex distinto, cada vez que cargamos la página. No queremos que siempre inicie en 0
    playerState.selectedTrackIndex = getRandomInt(0, playerState.playbackQueue.length - 1);

    playerState.status = PLAYER_STATE.READY;

    playerState.isPlaying = false;

    syncPlayerUI();

}

function renderPlaylistTracks() {

    // Creamos un fragmento para no esta haciendo appendchild en cada iteración del bucle
    const fragment = d.createDocumentFragment();

    const len = playerState.playbackQueue.length;

    for (let i = 0; i < len; i++) {

        // Obtenemos el track
        const track = playerState.playbackQueue[i];

        // Creamos un list item por cada track
        const li = d.createElement("li");

        // Creamos un dataset con el ID de cada track
        li.dataset.trackId = track.id;

        // Agregamos la clase "playlist-track" a cada list item
        li.classList.add("playlist-track");

        // Agregamos todos los elementos hijos del list item
        li.innerHTML = `
                    <div class="playlist-track__number">
                        <span class="track-number">${i + 1}</span>
                    </div>
                    <div class="playlist-track__info">
                        <h3 class="playlist-track__title">${track.title}</h3>
                        <p class="playlist-track__artist">${track.artist}</p>
                    </div>
                    <div class="playlist-track__duration">
                        <span class="track-duration">${formatDuration(track.durationSeconds)}</span>
                    </div>
                `;
        // Por cada iteración agregamos un list item al fragmento
        fragment.appendChild(li);
    }

    // Aquí agregamos todos los list item contenidos en el fragmento al DOM, por lo tanto ahora ya existen
    playlistTracks.replaceChildren(fragment);
}

// Delegación de eventos, cuando se hace click en una canción
function bindPlaylistTracksEvents() {

    // https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-a-element
    // playlistTracks.onclick = ({ target }) => {
    //     if (target.parentElement.parentElement.localName === "li") {
    //         const trackElement = target.parentElement.parentElement;
    //         console.log(trackElement);
    //     }
    // }

    playlistTracks.addEventListener("click", ({ target }) => {

        const trackElement = target.closest(".playlist-track");

        if (!trackElement) return;

        if (trackElement === currentTrackElement) {

            if (playerState.isPlaying) {
                pauseTrack();
            } else {
                playTrack();
            }

            return;
        }

        // si ya había uno activo, lo desactivamos
        if (currentTrackElement && currentTrackElement !== trackElement) {
            currentTrackElement.classList.remove("is-selected", "is-playing");
            removeBarsImage(currentTrackElement);
            removeDownloadButton(currentTrackElement);
        }

        // Asignamos la referencia a la variable currentTrackElement
        currentTrackElement = trackElement;

        // Actualizamos la UI agregando la clase is-selected
        trackElement.classList.add("is-selected");

        // Adjuntamos el icono de descargar
        attachDownloadButton(currentTrackElement);

        // Obtenemos el ID del track seleccionado
        const trackId = Number(trackElement.dataset.trackId);

        // Obtenemos el track buscando POR SU ID en el tracksMap
        const track = playerState.tracksMap.get(trackId);

        /** 
         * Al momento de cargar el track, no debemos desplazar el scroll hacia el track que selecciona el usuario manualmente.
         * Ya que es lógico pensar que el track esta en el área de visualización, por consiguiente no hace falta hacer scroll.
         * */
        loadTrack(track);

        // Reproducimos el audio, en el evento play del objeto audio, agregamos la clase is-playing
        playTrack();

        // Buscamos el índice del track
        playerState.selectedTrackIndex = playerState.playbackQueue.findIndex(track => track.id === trackId);
    });
}

// Función para setear el volumen
function setVolume(volume) {

    audioElement.volume = volume / 100;
    // console.log(`Audio element: ${audioElement.volume}`);

    volumeSlider.value = volume;
    // console.log(`Volume slider: ${volumeSlider.value}`);
    if (volumeValue) volumeValue.textContent = volume;

    if (volume > 0) {
        playerState.previousVolume = volume;
    }

    updateVolumeButtonUI(volume);
}

// Función para inicializar el volumen
function initializeVolume() {

    setVolume(DEFAULT_VOLUME)
}

// Función que habilita el modo aleatorio
function enableShuffle() {

    // Obtenemos el track actualmente en reproducción
    const currentTrack = getSelectedTrack();

    // Obtenemos la longitud del arreglo de tracks
    const len = playerState.playbackQueue.length;

    // Construimos un array con un elemento menos, ej. si hay 5 tracks, entonces new Array tendra lugar para 4 tracks
    let rest = new Array(len - 1);

    let k = 0;

    for (let i = 0; i < len; i++) {
        // Llenamos el array, sin el track actualmente en reproducción
        if (i === playerState.selectedTrackIndex) continue;
        rest[k++] = playerState.playbackQueue[i];
    }

    // Mezclamos el array, solo si tenemos 2 o más elementos
    if (len > 1) {
        shuffleArray(rest);
    }

    // Construimos la nueva cola
    playerState.playbackQueue = [currentTrack, ...rest];

    // Seteamos con 0, ya que el track actualmente en reproducción esta en la posición 0
    playerState.selectedTrackIndex = 0;
}

// Función que deshabilita el modo aleatorio
function disableShuffle() {
    // Track actualmente en reproducción
    const currentTrack = getSelectedTrack();

    // Devolvemos el orden original al array "playbackQueue"
    playerState.playbackQueue = [...playerState.originalPlaylist];

    // Este es un Map creado con los índices originales
    const originalIndex = playerState.trackIndexMap.get(currentTrack.id);

    playerState.selectedTrackIndex = originalIndex;
}

// Función para cargar un track
function loadTrack(track) {

    // Esta función debe verificar que todo este bien antes de llamar a las otras funciones
    if (!track) return;

    pauseTrack();

    audioElement.currentTime = 0;

    // Construimos el audio source
    const url = `${BASE_URL}${playlistName}/${track.audioUrl}`;

    // Llamamos a la función que se encarga de setear el source
    setAudioSource(url);

    // Seteamos el enlace de descarga de audio
    audioDownloadBtn.href = url;

    // UI, actualizamos título y artista
    updateTrackInfoUI(track);

    // UI, Actualizamos valores de tiempo
    updateCurrentTimeValues();

    // UI, actualizamos el contador X número de track de Y número de tracks
    updateTrackCounterUI(track);

    // UI, actualizamos el título del documento con información del track
    updateDocumentTitle(track);

}

// Función para manejar en termino de una canción en el evento ended del objeto audio
function handleTrackEnded() {

    switch (playerState.repeatMode) {

        case "one":
            audioElement.currentTime = 0;
            // Reproducimos el track
            playTrack();
            break;

        case "all":
            // Incrementamos el índice del siguiente track
            setNextTrackIndex();

            playSelectedTrack();
            break;

        case "none":
            handleEndedWithoutRepeat();
            break;
    }
}

function handleEndedWithoutRepeat() {

    const isLastTrack = playerState.selectedTrackIndex === playerState.playbackQueue.length - 1;

    if (isLastTrack) {
        resetToFirstTrack();
        return;
    }

    setNextTrackIndex();
    playSelectedTrack();
}

// Función que adjunta el botón de descarga a la canción en reproducción
function attachDownloadButton(listItem) {

    const container = listItem.querySelector('.playlist-track__duration');

    // mover icono (no clonar)
    container.appendChild(audioDownloadBtn);
}

// Función que remueve el botón de descarga de audio de la canción en reproducción
function removeDownloadButton(listItem) {

    const audioDownloadBtn = listItem.querySelector('.download-audio');

    if (audioDownloadBtn) audioDownloadBtn.remove();
}

// Función que adjunta la imagen de las barras a la canción en reproducción
function attachBarsImage(listItem) {

    const container = listItem.querySelector('.playlist-track__number');

    // mover icono (no clonar)
    container.appendChild(equalizerBars);
}

// Función que remueve la imagen de las barras de la canción en reproducción
function removeBarsImage(listItem) {

    const equalizerBars = listItem.querySelector('.equalizer-bars');

    if (equalizerBars) equalizerBars.remove();
}

// Resetea al primer track
function resetToFirstTrack() {

    playerState.selectedTrackIndex = 0;

    loadSelectedTrack();

    playerState.isPlaying = false;
}

// Selecciona y reproduce la canción seleccionada
function playSelectedTrack() {

    loadSelectedTrack();

    playTrack();
}

// Función para el manejo del cambio de canción
function handleTrackChange() {

    loadSelectedTrack();

    if (playerState.isPlaying) {
        playTrack();
    }
}

// Reproducimos el track
function playTrack() {
    // No podemos reproducir, si no se ha seteado la fuente de audio
    if (!audioElement.src) return;

    playAudio();
}

// Pausamos el track
function pauseTrack() {
    // Si el audio ya se encuentra pausado no hacemos nada
    if (audioElement.paused) return;

    pauseAudio();
}

// Reproducimos el audio
async function playAudio() {

    if (playerState.status === PLAYER_STATE.IDLE) return;

    try {
        const track = playerState.playbackQueue[playerState.selectedTrackIndex];
        if (!track) return;

        await audioElement.play();
        playerState.status = PLAYER_STATE.PLAYING;
        syncPlayerUI();

    } catch (error) {

        console.error(`Error en el intento de iniciar la reproducción:`, error);
    }
}

// Pausamos el audio
function pauseAudio() {

    if (playerState.status !== PLAYER_STATE.PLAYING) return;

    audioElement.pause();

    playerState.status = PLAYER_STATE.PAUSED;

    syncPlayerUI();
}

// Seteamos el audio source
function setAudioSource(url) {

    audioElement.src = url;
}

// Obtenemos el track seleccionado
function getSelectedTrack() {

    return playerState.playbackQueue[playerState.selectedTrackIndex];
}

function setNextTrackIndex() {

    playerState.selectedTrackIndex = (playerState.selectedTrackIndex + 1) % playerState.playbackQueue.length;
}

function setPreviousTrackIndex() {

    playerState.selectedTrackIndex = (playerState.selectedTrackIndex - 1 + playerState.playbackQueue.length) % playerState.playbackQueue.length;
}

function loadSelectedTrack() {

    const track = getSelectedTrack();

    loadTrack(track);

    // UI, actualizamos en la playlist el track que ha sido seleccionado
    updateSelectedTrackUI(track);
}

// Util functions
const playlistTracksContainer = d.querySelector(".playlist-tracks-container");

const scrollIntoTrackElement = trackElement => {

    const containerRect = playlistTracksContainer.getBoundingClientRect();
    const targetRect = trackElement.getBoundingClientRect();

    const delta = targetRect.top + targetRect.height / 2 - (containerRect.top + containerRect.height / 2);

    playlistTracksContainer.scrollBy({
        top: delta,
        behavior: "smooth"
    });
};

function scrollIfNecessary(trackElement) {
    const containerRect = playlistTracksContainer.getBoundingClientRect();
    const trackRect = trackElement.getBoundingClientRect();

    // Si esta por arriba subimos
    if (trackRect.top < containerRect.top) {
        playlistTracksContainer.scrollTop -= containerRect.top - trackRect.top;
        // Si esta por abajo bajamos
    } else if (trackRect.bottom > containerRect.bottom) {
        playlistTracksContainer.scrollTop += trackRect.bottom - containerRect.bottom;
    } else {
        // console.log("No fue necesario hacer scroll");
    }
}

// Request to server
const sendFetchHttpRequest = async (url, callback, method = "GET", data = {}) => {

    method = method.toUpperCase();

    const options = {
        method,
        headers: {}
    }

    if (method === 'GET') {
        const queryString = new URLSearchParams(data).toString();
        url += queryString ? `?${queryString}` : '';
    }

    if (method === 'POST') {
        options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
        options.body = new URLSearchParams(data).toString();
    }

    try {
        const response = await fetch(url + (/\?/.test(url) ? "&" : "?") + new Date().getTime(), options);
        if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

        const contentType = response.headers.get("content-type");
        // console.log(contentType); // application/json; charset=utf-8
        if (contentType &&
            contentType.toLowerCase().indexOf("application/json") >= 0) {
            // Content-Type: text/html; charset=UTF-8
            callback(await response.json()); // Esto asignaría la referencia a la variable
            // callback(await response.text()); // Para parsear el string con JSON.parse y asignar a la variable
        }
    } catch (error) {
        console.log(error.message);
    }
}

function getDurationParts(totalSeconds) {
    if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
        throw new TypeError("Total seconds must be a non-negative finite number");
    }
    // Int mod Int = Int
    const h = Math.floor(totalSeconds / 3600);
    const min = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60; // Segundos, conservando la parte fraccionaria

    return { h, min, s };
}

function formatDuration(totalSeconds) {

    const { h, min, s } = getDurationParts(totalSeconds);

    const paddedSeconds = String(Math.floor(s)).padStart(2, "0");

    return h > 0
        ? `${h}:${String(min).padStart(2, "0")}:${paddedSeconds}`
        : `${min}:${paddedSeconds}`;
}

function formatDurationLong(totalSeconds) {
    const { h, min, s } = getDurationParts(totalSeconds);

    const parts = [];

    if (h > 0) {
        parts.push(`${h} h`);
    }

    if (min > 0) {
        parts.push(`${min} min`);
    }

    if (s > 0) {
        parts.push(`${Math.floor(s)} s`);
    }

    return parts.length > 0 ? parts.join(" ") : "0 s";
}

const getRandomInt = (min, max) => {

    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// https://introcs.cs.princeton.edu/java/14array/Deck.java.html
const shuffleArray = arr => {

    const n = arr.length;

    for (let i = 0; i < n; i++) {

        const r = i + Math.floor(Math.random() * (n - i));

        [arr[i], arr[r]] = [arr[r], arr[i]];
    }

    return arr;
}

const parseName = name => {

    const dot = name.lastIndexOf(".");

    const sep = name.indexOf(" - ");

    return {
        artist: name.slice(0, sep),
        title: name.slice(sep + 3, dot)
    }
}

// Return duración total de la playlist en segundos
function getPlaylistTotalDuration(tracks) {
    let totalDuration = 0;
    const len = tracks.length;
    for (let i = 0; i < len; i++) {
        totalDuration += tracks[i].durationSeconds;
    }
    return totalDuration;
}

// Return tamaño total de la playlist en bytes
function getPlaylistTotalSize(tracks) {
    let totalSize = 0;
    const len = tracks.length;
    for (let i = 0; i < len; i++) {
        totalSize += tracks[i].sizeBytes;
    }
    return totalSize;
}

function getPlaylistStats(tracks) {
    console.log("Número de canciones: " + tracks.length);
    console.log(`Tiempo de duración de la playlist: ${formatDurationLong(getPlaylistTotalDuration(tracks))}`);
    console.log("Tamaño de la playlist: " + JSON.stringify(getSizeInUnits(getPlaylistTotalSize(tracks)), null, 2));
}

function getSizeInUnits(bytes) {
    /**
     * https://www.bipm.org/en/measurement-units/si-prefixes
     * 
     * 10^0  = 1 B
     * 10^3  = 1_000 B
     * 10^6  = 1_000_000 B
     * 10^9  = 1_000_000_000 B
     * 10^12 = 1_000_000_000_000 B
     * ...
     * 10^30 = ... B
     * 
     * 10³=1000 => base = 10; exponente = 3; potencia 1000
     * log 10 (1000) = 3
     */

    // const units = ["B", "kB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB", "RB", "QB"];
    const units = ["B", "kB", "MB", "GB", "TB"];

    const result = {};

    const exponent = Math.min(Math.floor(Math.log10(bytes) / 3), units.length - 1);
    console.log("Unidad apropiada para mostrar el tamaño total de la playlist: " + units[exponent]);

    let value = bytes;

    for (let i = 0; i < units.length; i++) {

        // result[units[i]] = bytes / (10 ** (3 * i));
        result[units[i]] = value;
        // Puede diferir con el tamaño que muestra Windows. Windows utiliza la base 2. 2^10 = 1024. Aquí estamos
        // utilizando la base 10. 10^3 = 1000.
        value /= 1000;
    }

    return result;
}

function setRandomBackgroundColor() {
    document.body.style.backgroundColor = getRandomRGB();
}

function getRandomRGB(sup = 255) {
    if (1 > sup) sup = 1;
    if (sup > 255) sup = 255;
    const red = getRandomInt(0, sup);
    const green = getRandomInt(0, sup);
    const blue = getRandomInt(0, sup);
    return `rgb(${red}, ${green}, ${blue})`;
}