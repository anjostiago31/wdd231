
/* ==========================================
   TEMPO SP
   RADAR METEOROLÓGICO DA PÁGINA INICIAL
========================================== */

"use strict";

/* ==========================================
   CONFIGURAÇÕES
========================================== */

const RADAR_CONFIG = {

    api: "https://api.rainviewer.com/public/weather-maps.json",

    latitude: -22.45,

    longitude: -48.90,

    zoom: 6,

    opacidade: 0.8,

    intervalo: 10 * 60 * 1000,

    tempoLimite: 20000

};

/* ==========================================
   VARIÁVEIS
========================================== */

let mapaRadarInicio = null;

let camadaRadarInicio = null;

let ultimoRegistroRadar = null;

let atualizandoRadar = false;

let elementosRadar = {};

/* ==========================================
   INICIALIZAÇÃO
========================================== */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        inicializarRadarInicio
    );

} else {

    inicializarRadarInicio();

}

function inicializarRadarInicio() {

    elementosRadar = {

        mapa: document.getElementById(
            "radar-inicio"
        ),

        status: document.getElementById(
            "radar-inicio-status"
        ),

        horario: document.getElementById(
            "radar-inicio-horario"
        )

    };

    if (!elementosRadar.mapa) {

        console.error(
            "Tempo SP: elemento radar-inicio não encontrado."
        );

        return;

    }

    if (typeof L === "undefined") {

        atualizarStatusRadar(
            "Não foi possível carregar a biblioteca do mapa.",
            "erro"
        );

        return;

    }

    console.log(
        "Tempo SP: inicializando radar da página inicial..."
    );

    criarMapaRadarInicio();

    atualizarRadarInicio();

    /* Atualização automática */

    setInterval(() => {

        if (!document.hidden) {

            atualizarRadarInicio();

        }

    }, RADAR_CONFIG.intervalo);

    /* Atualiza ao retornar para a página */

    document.addEventListener(
        "visibilitychange",
        () => {

            if (!document.hidden) {

                mapaRadarInicio.invalidateSize();

                atualizarRadarInicio();

            }

        }
    );

    /* Ajusta o tamanho do mapa */

    window.addEventListener("resize", () => {

        if (mapaRadarInicio) {

            mapaRadarInicio.invalidateSize();

        }

    });

}

/* ==========================================
   CRIAÇÃO DO MAPA
========================================== */

function criarMapaRadarInicio() {

    mapaRadarInicio = L.map(
        elementosRadar.mapa,
        {

            center: [

                RADAR_CONFIG.latitude,

                RADAR_CONFIG.longitude

            ],

            zoom: RADAR_CONFIG.zoom,

            minZoom: 5,

            maxZoom: 7,

            zoomControl: false,

            dragging: false,

            scrollWheelZoom: false,

            doubleClickZoom: false,

            boxZoom: false,

            touchZoom: false,

            keyboard: false,

            attributionControl: true

        }
    );

    /* ======================================
       MAPA BASE - OPENSTREETMAP
    ====================================== */

    L.tileLayer(

        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

        {

            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',

            maxZoom: 7

        }

    ).addTo(mapaRadarInicio);

    mapaRadarInicio.attributionControl.setPrefix(false);

    /* Corrige o tamanho após a renderização */

    setTimeout(() => {

        mapaRadarInicio.invalidateSize();

    }, 300);

    console.log(
        "Tempo SP: mapa base criado."
    );

}

/* ==========================================
   CONSULTA AO RAINVIEWER
========================================== */

async function atualizarRadarInicio() {

    if (atualizandoRadar || !mapaRadarInicio) {

        return;

    }

    atualizandoRadar = true;

    try {

        atualizarStatusRadar(

            "Consultando radar meteorológico...",

            "carregando"

        );

        /* Consulta os registros disponíveis */

        const resposta = await fetch(

            RADAR_CONFIG.api,

            {

                cache: "no-cache",

                signal: AbortSignal.timeout(15000)

            }

        );

        if (!resposta.ok) {

            throw new Error(

                `Erro HTTP: ${resposta.status}`

            );

        }

        const dados = await resposta.json();

        const registros = dados.radar?.past;

        /* Validação dos dados */

        if (

            !dados.host ||

            !Array.isArray(registros) ||

            registros.length === 0

        ) {

            throw new Error(

                "Nenhum registro de radar disponível."

            );

        }

        /* ==================================
           SELECIONA O REGISTRO MAIS RECENTE
        ================================== */

        const ultimoRegistro = registros.reduce(

            (maisRecente, registro) =>

                registro.time > maisRecente.time

                    ? registro

                    : maisRecente

        );

        console.log(

            "Tempo SP: último registro do radar:",

            ultimoRegistro

        );

        /* Evita carregar novamente a mesma imagem */

        if (

            ultimoRegistroRadar === ultimoRegistro.time &&

            camadaRadarInicio

        ) {

            atualizarStatusRadar(

                "Último registro disponível",

                "sucesso"

            );

            return;

        }

        /* ==================================
           ENDEREÇO DAS IMAGENS DO RADAR
        ================================== */

        const urlRadar =

            `${dados.host}${ultimoRegistro.path}` +

            "/256/{z}/{x}/{y}/2/1_1.png";

        console.log(

            "Tempo SP: endereço do radar:",

            urlRadar

        );

        /* ==================================
           CRIAÇÃO DA CAMADA METEOROLÓGICA
        ================================== */

        const novaCamada = L.tileLayer(

            urlRadar,

            {

                opacity: 0,

                tileSize: 256,

                maxNativeZoom: 7,

                maxZoom: 7,

                zIndex: 10,

                attribution:
                    '<a href="https://www.rainviewer.com/">RainViewer</a>'

            }

        );

        /* Aguarda o carregamento das imagens */

        await carregarCamadaRadar(novaCamada);

        /* Remove a camada meteorológica anterior */

        if (camadaRadarInicio) {

            mapaRadarInicio.removeLayer(

                camadaRadarInicio

            );

        }

        /* Exibe a nova camada */

        camadaRadarInicio = novaCamada;

        camadaRadarInicio.setOpacity(

            RADAR_CONFIG.opacidade

        );

        ultimoRegistroRadar = ultimoRegistro.time;

        /* Atualiza o horário */

        atualizarHorarioRadar(

            ultimoRegistro.time

        );

        atualizarStatusRadar(

            "Último registro disponível",

            "sucesso"

        );

        console.log(

            "Tempo SP: radar inicial atualizado com sucesso."

        );

    } catch (erro) {

        console.error(

            "Tempo SP: erro no radar da página inicial:",

            erro

        );

        /* Preserva a imagem anterior em caso de falha */

        if (camadaRadarInicio) {

            atualizarStatusRadar(

                "Atualização indisponível. Exibindo registro anterior.",

                "erro"

            );

        } else {

            atualizarStatusRadar(

                "Radar temporariamente indisponível.",

                "erro"

            );

        }

    } finally {

        atualizandoRadar = false;

    }

}

/* ==========================================
   CARREGAMENTO DAS IMAGENS DO RADAR
========================================== */

function carregarCamadaRadar(camada) {

    return new Promise((resolve, reject) => {

        let imagensCarregadas = 0;

        let imagensComErro = 0;

        const temporizador = setTimeout(() => {

            camada.off();

            mapaRadarInicio.removeLayer(camada);

            reject(

                new Error(

                    "Tempo limite de carregamento do radar."

                )

            );

        }, RADAR_CONFIG.tempoLimite);

        /* Imagem carregada */

        camada.on("tileload", () => {

            imagensCarregadas++;

        });

        /* Erro no carregamento de imagem */

        camada.on("tileerror", evento => {

            imagensComErro++;

            console.warn(

                "Tempo SP: falha em imagem do radar.",

                evento

            );

        });

        /* Finalização do carregamento */

        camada.once("load", () => {

            clearTimeout(temporizador);

            if (

                imagensCarregadas === 0 ||

                imagensComErro > 0

            ) {

                mapaRadarInicio.removeLayer(camada);

                reject(

                    new Error(

                        "Não foi possível carregar todas as imagens do radar."

                    )

                );

                return;

            }

            resolve();

        });

        /* Adiciona a camada ao mapa */

        camada.addTo(mapaRadarInicio);

    });

}

/* ==========================================
   DATA E HORÁRIO DO REGISTRO
========================================== */

function atualizarHorarioRadar(timestamp) {

    if (!elementosRadar.horario) {

        return;

    }

    const data = new Date(

        timestamp * 1000

    );

    const horarioFormatado =

        new Intl.DateTimeFormat(

            "pt-BR",

            {

                timeZone: "America/Sao_Paulo",

                day: "2-digit",

                month: "2-digit",

                year: "numeric",

                hour: "2-digit",

                minute: "2-digit"

            }

        ).format(data);

    elementosRadar.horario.textContent =

        `Imagem de: ${horarioFormatado}`;

}

/* ==========================================
   MENSAGENS DE STATUS
========================================== */

function atualizarStatusRadar(mensagem, status) {

    if (!elementosRadar.status) {

        return;

    }

    elementosRadar.status.textContent = mensagem;

    elementosRadar.status.dataset.status = status;

}
