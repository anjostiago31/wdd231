
/* =========================================
   TEMPO SP
   RADAR METEOROLÓGICO
   Arquivo: js/radar.js
========================================= */

import {
    carregarMunicipios,
    consultarMunicipios,
    consultarClima,
    normalizarTexto,
    obterCondicao,
    formatarNumero,
    formatarData
} from "./api.js";


/* =========================================
   CONFIGURAÇÕES
========================================= */

const CONFIG = {
    centro: [-22.25, -48.80],
    zoomInicial: 7,
    zoomMinimo: 5,
    zoomMaximo: 12,

    radarAPI:
        "https://api.rainviewer.com/public/weather-maps.json",

    intervaloAtualizacao: 600000,

    opacidadeInicial: 0.65,

    velocidadeInicial: 800
};


/* =========================================
   ESTADO DA APLICAÇÃO
========================================= */

let mapa = null;

let camadaMunicipios = null;
let camadaRadar = null;

let municipios = [];

const marcadores = new Map();
const dadosMeteorologicos = new Map();

let registrosRadar = [];
let servidorRadar = "";
let indiceRadar = 0;

let temporizadorRadar = null;
let reproduzindo = false;

let atualizandoRadar = false;
let atualizandoMunicipios = false;

let municipioSelecionado = null;
let identificadorConsulta = 0;

let ultimaConsulta = null;


/* =========================================
   ELEMENTOS DO HTML
========================================= */

const elementos = {

    totalMunicipios:
        document.getElementById("total-municipios"),

    totalMarcadores:
        document.getElementById("total-marcadores"),

    totalMonitorados:
        document.getElementById("total-monitorados"),

    ultimaConsulta:
        document.getElementById("ultima-consulta"),

    formulario:
        document.getElementById("formulario-mapa"),

    pesquisa:
        document.getElementById("pesquisa-mapa"),

    listaMunicipios:
        document.getElementById("lista-municipios"),

    camada:
        document.getElementById("camada-mapa"),

    filtro:
        document.getElementById("filtro-mapa"),

    centralizar:
        document.getElementById("centralizar-mapa"),

    atualizar:
        document.getElementById("atualizar-mapa"),

    mensagemMapa:
        document.getElementById("mensagem-mapa"),

    mapa:
        document.getElementById("mapa-sp"),

    legenda:
        document.getElementById("legenda-mapa"),

    radarStatus:
        document.getElementById("radar-status"),

    exibirRadar:
        document.getElementById("exibir-radar"),

    exibirMunicipios:
        document.getElementById("exibir-municipios"),

    radarAnterior:
        document.getElementById("radar-anterior"),

    radarReproduzir:
        document.getElementById("radar-reproduzir"),

    radarProximo:
        document.getElementById("radar-proximo"),

    radarAtualizar:
        document.getElementById("radar-atualizar"),

    radarTempo:
        document.getElementById("radar-tempo"),

    radarHorario:
        document.getElementById("radar-horario"),

    transparencia:
        document.getElementById("radar-transparencia"),

    transparenciaValor:
        document.getElementById(
            "radar-transparencia-valor"
        ),

    velocidade:
        document.getElementById("radar-velocidade"),

    painelMunicipio:
        document.getElementById("painel-municipio"),

    municipioTitulo:
        document.getElementById("municipio-titulo"),

    municipioCoordenadas:
        document.getElementById(
            "municipio-coordenadas"
        ),

    mensagemMunicipio:
        document.getElementById("mensagem-municipio"),

    municipioDados:
        document.getElementById("municipio-dados"),

    temperatura:
        document.getElementById("mapa-temperatura"),

    condicao:
        document.getElementById("mapa-condicao"),

    sensacao:
        document.getElementById("mapa-sensacao"),

    umidade:
        document.getElementById("mapa-umidade"),

    vento:
        document.getElementById("mapa-vento"),

    rajadas:
        document.getElementById("mapa-rajadas"),

    precipitacao:
        document.getElementById("mapa-precipitacao"),

    pressao:
        document.getElementById("mapa-pressao"),

    municipioAtualizacao:
        document.getElementById(
            "municipio-atualizacao"
        ),

    linkPrevisao:
        document.getElementById("link-previsao")

};


/* =========================================
   FUNÇÕES AUXILIARES
========================================= */

function definirTexto(elemento, texto) {

    if (elemento) {
        elemento.textContent = texto;
    }

}


function formatarMedida(valor, unidade, casas = 0) {

    if (
        valor === null ||
        valor === undefined ||
        !Number.isFinite(Number(valor))
    ) {
        return "--";
    }

    return `${formatarNumero(
        Number(valor),
        casas
    )} ${unidade}`;

}


function formatarHorarioRadar(timestamp) {

    return new Intl.DateTimeFormat("pt-BR", {

        timeZone: "America/Sao_Paulo",

        day: "2-digit",
        month: "2-digit",
        year: "numeric",

        hour: "2-digit",
        minute: "2-digit"

    }).format(new Date(timestamp * 1000));

}


function mostrarMensagemMapa(
    mensagem,
    erro = false
) {

    definirTexto(
        elementos.mensagemMapa,
        mensagem
    );

    elementos.mensagemMapa.classList.toggle(
        "mensagem-erro",
        erro
    );

}


function mostrarStatusRadar(
    mensagem,
    erro = false
) {

    definirTexto(
        elementos.radarStatus,
        mensagem
    );

    elementos.radarStatus.classList.toggle(
        "mensagem-erro",
        erro
    );

}


/* =========================================
   INICIALIZAÇÃO DO MAPA LEAFLET
========================================= */

function inicializarMapa() {

    if (typeof window.L === "undefined") {

        throw new Error(
            "A biblioteca Leaflet não foi carregada."
        );

    }

    mapa = L.map("mapa-sp", {

        center: CONFIG.centro,

        zoom: CONFIG.zoomInicial,

        minZoom: CONFIG.zoomMinimo,

        maxZoom: CONFIG.zoomMaximo,

        scrollWheelZoom: true,

        zoomControl: true

    });


    /* BASE CARTOGRÁFICA */

    L.tileLayer(

        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

        {

            maxZoom: CONFIG.zoomMaximo,

            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

        }

    ).addTo(mapa);


    /* CAMADA EXCLUSIVA DO RADAR */

    mapa.createPane("radarPane");

    mapa.getPane("radarPane").style.zIndex = 350;

    mapa.getPane("radarPane").style.pointerEvents =
        "none";


    /* CAMADA DOS MUNICÍPIOS */

    mapa.createPane("municipiosPane");

    mapa.getPane("municipiosPane").style.zIndex =
        450;

    camadaMunicipios = L.layerGroup();

    camadaMunicipios.addTo(mapa);


    /* ESCALA CARTOGRÁFICA */

    L.control.scale({

        position: "bottomleft",

        metric: true,

        imperial: false

    }).addTo(mapa);


    /* AJUSTE RESPONSIVO */

    window.addEventListener("resize", () => {

        mapa.invalidateSize();

    });


    console.log(
        "Mapa Leaflet inicializado com sucesso."
    );

}


/* =========================================
   CENTRALIZAR MAPA
========================================= */

function centralizarMapa() {

    if (!mapa) {
        return;
    }

    if (municipios.length > 0) {

        const coordenadas = municipios.map(
            municipio => [

                Number(municipio.latitude),

                Number(municipio.longitude)

            ]
        );

        mapa.fitBounds(coordenadas, {

            padding: [25, 25],

            maxZoom: CONFIG.zoomInicial

        });

    } else {

        mapa.setView(
            CONFIG.centro,
            CONFIG.zoomInicial
        );

    }

}


/* =========================================
   CLASSIFICAÇÃO DAS CONDIÇÕES DO TEMPO
========================================= */

function classificarCondicao(codigo) {

    if (
        codigo === null ||
        codigo === undefined
    ) {

        return "sem-dados";

    }

    codigo = Number(codigo);

    if (codigo === 0) {
        return "ensolarado";
    }

    if (codigo === 1 || codigo === 2) {
        return "parcialmente-nublado";
    }

    if (codigo === 3) {
        return "nublado";
    }

    if ([45, 48].includes(codigo)) {
        return "nevoeiro";
    }

    if ([51, 53, 55, 56, 57].includes(codigo)) {
        return "garoa";
    }

    if ([61, 63, 66, 80, 81].includes(codigo)) {
        return "chuva";
    }

    if ([65, 67, 82].includes(codigo)) {
        return "chuva-forte";
    }

    if (
        [71, 73, 75, 77, 85, 86].includes(codigo)
    ) {
        return "neve";
    }

    if ([95, 96, 99].includes(codigo)) {
        return "tempestade";
    }

    return "sem-dados";

}


/* =========================================
   LEGENDAS METEOROLÓGICAS
========================================= */

const LEGENDAS = {

    condicao: [

        { cor: "#eab308", texto: "Ensolarado" },

        {
            cor: "#f59e0b",
            texto: "Parcialmente nublado"
        },

        { cor: "#64748b", texto: "Nublado" },

        { cor: "#a8a29e", texto: "Nevoeiro" },

        { cor: "#38bdf8", texto: "Garoa" },

        { cor: "#2563eb", texto: "Chuva" },

        { cor: "#1e40af", texto: "Chuva forte" },

        { cor: "#7c3aed", texto: "Tempestade" },

        { cor: "#bae6fd", texto: "Neve" },

        { cor: "#94a3b8", texto: "Sem consulta" }

    ],

    temperatura: [

        { cor: "#1d4ed8", texto: "Abaixo de 10 °C" },

        { cor: "#38bdf8", texto: "10 a 19,9 °C" },

        { cor: "#16a34a", texto: "20 a 24,9 °C" },

        { cor: "#eab308", texto: "25 a 29,9 °C" },

        { cor: "#ea580c", texto: "30 a 34,9 °C" },

        { cor: "#dc2626", texto: "35 °C ou mais" },

        { cor: "#94a3b8", texto: "Sem consulta" }

    ],

    umidade: [

        { cor: "#dc2626", texto: "Abaixo de 20%" },

        { cor: "#ea580c", texto: "20 a 39%" },

        { cor: "#eab308", texto: "40 a 59%" },

        { cor: "#16a34a", texto: "60 a 79%" },

        { cor: "#2563eb", texto: "80% ou mais" },

        { cor: "#94a3b8", texto: "Sem consulta" }

    ],

    vento: [

        { cor: "#16a34a", texto: "Abaixo de 10 km/h" },

        { cor: "#65a30d", texto: "10 a 19,9 km/h" },

        { cor: "#eab308", texto: "20 a 39,9 km/h" },

        { cor: "#ea580c", texto: "40 a 59,9 km/h" },

        { cor: "#dc2626", texto: "60 km/h ou mais" },

        { cor: "#94a3b8", texto: "Sem consulta" }

    ],

    precipitacao: [

        { cor: "#16a34a", texto: "0 mm" },

        { cor: "#38bdf8", texto: "Acima de 0 e abaixo de 2 mm" },

        { cor: "#2563eb", texto: "2 a 9,9 mm" },

        { cor: "#1e40af", texto: "10 a 24,9 mm" },

        { cor: "#7c3aed", texto: "25 mm ou mais" },

        { cor: "#94a3b8", texto: "Sem consulta" }

    ]

};


/* =========================================
   OBTER COR DO MARCADOR
========================================= */

function obterCorMarcador(clima) {

    const corSemDados = "#94a3b8";

    if (!clima) {
        return corSemDados;
    }

    const camada = elementos.camada.value;

    switch (camada) {

        case "temperatura": {

            const valor = clima.temperature_2m;

            if (!Number.isFinite(valor)) {
                return corSemDados;
            }

            if (valor < 10) return "#1d4ed8";
            if (valor < 20) return "#38bdf8";
            if (valor < 25) return "#16a34a";
            if (valor < 30) return "#eab308";
            if (valor < 35) return "#ea580c";

            return "#dc2626";

        }

        case "umidade": {

            const valor = clima.relative_humidity_2m;

            if (!Number.isFinite(valor)) {
                return corSemDados;
            }

            if (valor < 20) return "#dc2626";
            if (valor < 40) return "#ea580c";
            if (valor < 60) return "#eab308";
            if (valor < 80) return "#16a34a";

            return "#2563eb";

        }

        case "vento": {

            const valor = clima.wind_speed_10m;

            if (!Number.isFinite(valor)) {
                return corSemDados;
            }

            if (valor < 10) return "#16a34a";
            if (valor < 20) return "#65a30d";
            if (valor < 40) return "#eab308";
            if (valor < 60) return "#ea580c";

            return "#dc2626";

        }

        case "precipitacao": {

            const valor = clima.precipitation;

            if (!Number.isFinite(valor)) {
                return corSemDados;
            }

            if (valor === 0) return "#16a34a";
            if (valor < 2) return "#38bdf8";
            if (valor < 10) return "#2563eb";
            if (valor < 25) return "#1e40af";

            return "#7c3aed";

        }

        default: {

            const cores = {

                "ensolarado": "#eab308",

                "parcialmente-nublado": "#f59e0b",

                "nublado": "#64748b",

                "nevoeiro": "#a8a29e",

                "garoa": "#38bdf8",

                "chuva": "#2563eb",

                "chuva-forte": "#1e40af",

                "tempestade": "#7c3aed",

                "neve": "#bae6fd",

                "sem-dados": corSemDados

            };

            return cores[
                classificarCondicao(
                    clima.weather_code
                )
            ] || corSemDados;

        }

    }

}


/* =========================================
   ATUALIZAR LEGENDA
========================================= */

function atualizarLegenda() {

    const camada = elementos.camada.value;

    const itens =
        LEGENDAS[camada] || LEGENDAS.condicao;

    elementos.legenda.replaceChildren();

    itens.forEach(item => {

        const div = document.createElement("div");

        div.className = "legenda-item";

        const cor = document.createElement("span");

        cor.className = "legenda-cor";

        cor.style.backgroundColor = item.cor;

        cor.setAttribute("aria-hidden", "true");

        const texto = document.createElement("span");

        texto.textContent = item.texto;

        div.append(cor, texto);

        elementos.legenda.appendChild(div);

    });

}


/* =========================================
   CARREGAR MUNICÍPIOS
========================================= */

async function inicializarMunicipios() {

    mostrarMensagemMapa(
        "Carregando municípios paulistas..."
    );

    const resultado = await carregarMunicipios();

    municipios = Array.isArray(resultado)
        ? resultado
        : resultado.municipios || [];

    municipios = municipios.filter(municipio =>

        municipio.latitude !== null &&

        municipio.longitude !== null &&

        Number.isFinite(
            Number(municipio.latitude)
        ) &&

        Number.isFinite(
            Number(municipio.longitude)
        )

    );

    if (municipios.length === 0) {

        throw new Error(
            "Nenhum município foi encontrado."
        );

    }

    preencherListaMunicipios();

    criarMarcadores();

    centralizarMapa();

    atualizarIndicadores();

    atualizarLegenda();

    mostrarMensagemMapa(

        `${municipios.length} municípios disponíveis no mapa.`

    );

    console.log(

        `${municipios.length} municípios carregados.`

    );

}


/* =========================================
   LISTA DE PESQUISA
========================================= */

function preencherListaMunicipios() {

    elementos.listaMunicipios.replaceChildren();

    const fragmento =
        document.createDocumentFragment();

    municipios.forEach(municipio => {

        const opcao =
            document.createElement("option");

        opcao.value = municipio.nome;

        fragmento.appendChild(opcao);

    });

    elementos.listaMunicipios.appendChild(
        fragmento
    );

}


/* =========================================
   CRIAR MARCADORES
========================================= */

function criarMarcadores() {

    camadaMunicipios.clearLayers();

    marcadores.clear();

    municipios.forEach(municipio => {

        const marcador = L.circleMarker(

            [

                Number(municipio.latitude),

                Number(municipio.longitude)

            ],

            {

                pane: "municipiosPane",

                radius: municipio.capital
                    ? 8
                    : municipio.destaque
                        ? 6
                        : 4,

                color: "#ffffff",

                weight: 1,

                fillColor: "#94a3b8",

                fillOpacity: 0.9

            }

        );

        const titulo =
            document.createElement("span");

        titulo.textContent = municipio.nome;

        marcador.bindTooltip(titulo, {

            direction: "top",

            offset: [0, -5]

        });

        marcador.on("click", () => {

            selecionarMunicipio(municipio);

        });

        marcadores.set(

            String(municipio.id),

            marcador

        );

        camadaMunicipios.addLayer(marcador);

    });

    aplicarFiltros();

}


/* =========================================
   ATUALIZAR MARCADORES
========================================= */

function atualizarMarcadores() {

    municipios.forEach(municipio => {

        const id = String(municipio.id);

        const marcador = marcadores.get(id);

        const clima = dadosMeteorologicos.get(id);

        if (!marcador) {
            return;
        }

        marcador.setStyle({

            fillColor: obterCorMarcador(clima),

            fillOpacity: clima ? 0.95 : 0.65,

            weight: clima ? 1.5 : 1

        });

        const tooltip =
            document.createElement("div");

        const nome =
            document.createElement("strong");

        nome.textContent = municipio.nome;

        tooltip.appendChild(nome);

        if (clima) {

            const temperatura =
                document.createElement("div");

            temperatura.textContent =
                formatarMedida(
                    clima.temperature_2m,
                    "°C",
                    1
                );

            const condicao =
                document.createElement("div");

            condicao.textContent = obterCondicao(

                clima.weather_code,

                clima.is_day

            ).descricao;

            tooltip.append(
                temperatura,
                condicao
            );

        }

        marcador.setTooltipContent(tooltip);

    });

    aplicarFiltros();

}


/* =========================================
   FILTRAR MUNICÍPIOS
========================================= */

function aplicarFiltros() {

    if (!camadaMunicipios) {
        return;
    }

    const filtro = elementos.filtro.value;

    camadaMunicipios.clearLayers();

    municipios.forEach(municipio => {

        const id = String(municipio.id);

        const marcador = marcadores.get(id);

        const clima = dadosMeteorologicos.get(id);

        if (!marcador) {
            return;
        }

        let exibir = false;

        switch (filtro) {

            case "destaques":

                exibir = Boolean(
                    municipio.destaque
                );

                break;

            case "monitorados":

                exibir = Boolean(clima);

                break;

            case "chuva":

                exibir = Boolean(clima) && (

                    Number(clima.precipitation) > 0 ||

                    [

                        "garoa",

                        "chuva",

                        "chuva-forte",

                        "tempestade"

                    ].includes(

                        classificarCondicao(
                            clima.weather_code
                        )

                    )

                );

                break;

            case "tempestade":

                exibir = Boolean(clima) &&

                    classificarCondicao(
                        clima.weather_code
                    ) === "tempestade";

                break;

            default:

                exibir = true;

        }

        if (exibir) {

            camadaMunicipios.addLayer(marcador);

        }

    });

    atualizarIndicadores();

    const quantidade =
        camadaMunicipios.getLayers().length;

    if (
        filtro === "chuva" ||
        filtro === "tempestade"
    ) {

        mostrarMensagemMapa(

            `${quantidade} municípios encontrados entre os ${dadosMeteorologicos.size} consultados. Os demais ainda não possuem dados carregados.`

        );

    } else {

        mostrarMensagemMapa(

            `${quantidade} municípios selecionados no mapa.`

        );

    }

}


/* =========================================
   INDICADORES
========================================= */

function atualizarIndicadores() {

    definirTexto(

        elementos.totalMunicipios,

        municipios.length

    );

    definirTexto(

        elementos.totalMarcadores,

        camadaMunicipios &&
        elementos.exibirMunicipios.checked

            ? camadaMunicipios.getLayers().length

            : 0

    );

    definirTexto(

        elementos.totalMonitorados,

        dadosMeteorologicos.size

    );

    definirTexto(

        elementos.ultimaConsulta,

        ultimaConsulta

            ? ultimaConsulta.toLocaleTimeString(

                "pt-BR",

                {

                    timeZone: "America/Sao_Paulo",

                    hour: "2-digit",

                    minute: "2-digit"

                }

            )

            : "--"

    );

}


/* =========================================
   CONSULTAR MUNICÍPIOS EM DESTAQUE
========================================= */

async function atualizarCondicoes() {

    if (atualizandoMunicipios) {
        return;
    }

    if (municipios.length === 0) {
        return;
    }

    atualizandoMunicipios = true;

    elementos.atualizar.disabled = true;

    mostrarMensagemMapa(
        "Consultando condições meteorológicas..."
    );

    try {

        let destaques = municipios.filter(

            municipio => municipio.destaque

        );

        if (destaques.length === 0) {

            destaques = municipios.slice(0, 20);

        }

        const resultado =
            await consultarMunicipios(destaques);

        const lista = Array.isArray(resultado)
            ? resultado
            : [];

        let quantidadeAtualizada = 0;

        lista.forEach(municipio => {

            const clima =
                municipio.clima || municipio.current;

            if (clima) {

                dadosMeteorologicos.set(

                    String(municipio.id),

                    clima

                );

                quantidadeAtualizada++;

            }

        });

        if (quantidadeAtualizada === 0) {

            throw new Error(
                "Nenhum dado meteorológico foi recebido."
            );

        }

        ultimaConsulta = new Date();

        atualizarMarcadores();

        atualizarIndicadores();

        mostrarMensagemMapa(

            `${quantidadeAtualizada} municípios atualizados. Selecione outros municípios para consultar suas condições.`

        );

        console.log(

            `${quantidadeAtualizada} municípios consultados.`

        );

    } catch (erro) {

        console.error(

            "Erro na consulta meteorológica:",

            erro

        );

        mostrarMensagemMapa(

            "Não foi possível atualizar as condições meteorológicas. Tente novamente.",

            true

        );

    } finally {

        atualizandoMunicipios = false;

        elementos.atualizar.disabled = false;

    }

}


/* =========================================
   PESQUISAR MUNICÍPIO
========================================= */

function pesquisarMunicipio(evento) {

    evento.preventDefault();

    const pesquisa = normalizarTexto(

        elementos.pesquisa.value.trim()

    );

    if (!pesquisa) {
        return;
    }

    let municipio = municipios.find(item =>

        normalizarTexto(item.nome) === pesquisa

    );

    if (!municipio) {

        const encontrados = municipios.filter(item =>

            normalizarTexto(item.nome).includes(
                pesquisa
            )

        );

        if (encontrados.length === 1) {

            municipio = encontrados[0];

        } else if (encontrados.length > 1) {

            mostrarMensagemMapa(

                "Mais de um município encontrado. Selecione o nome completo na lista.",

                true

            );

            return;

        }

    }

    if (!municipio) {

        mostrarMensagemMapa(

            "Município não encontrado no estado de São Paulo.",

            true

        );

        return;

    }

    elementos.pesquisa.value = municipio.nome;

    elementos.filtro.value = "todos";

    elementos.exibirMunicipios.checked = true;

    if (!mapa.hasLayer(camadaMunicipios)) {

        camadaMunicipios.addTo(mapa);

    }

    aplicarFiltros();

    mapa.setView(

        [

            Number(municipio.latitude),

            Number(municipio.longitude)

        ],

        9

    );

    selecionarMunicipio(municipio);

}


/* =========================================
   SELECIONAR MUNICÍPIO
========================================= */

async function selecionarMunicipio(municipio) {

    municipioSelecionado = municipio;

    const consultaAtual = ++identificadorConsulta;

    elementos.painelMunicipio.hidden = false;

    elementos.painelMunicipio.setAttribute(

        "aria-busy",

        "true"

    );

    elementos.municipioDados.hidden = true;

    definirTexto(

        elementos.municipioTitulo,

        `${municipio.nome} - SP`

    );

    definirTexto(

        elementos.municipioCoordenadas,

        `Latitude: ${Number(
            municipio.latitude
        ).toFixed(4)} | Longitude: ${Number(
            municipio.longitude
        ).toFixed(4)}`

    );

    definirTexto(

        elementos.municipioAtualizacao,

        "--"

    );

    definirTexto(

        elementos.mensagemMunicipio,

        "Consultando condições meteorológicas..."

    );

    elementos.linkPrevisao.href =

        `previsao.html?municipio=${encodeURIComponent(
            municipio.id
        )}`;

    try {

        const resultado = await consultarClima(

            Number(municipio.latitude),

            Number(municipio.longitude)

        );

        const clima =

            resultado.current ||

            resultado.clima;

        if (!clima) {

            throw new Error(

                "Dados meteorológicos indisponíveis."

            );

        }

        dadosMeteorologicos.set(

            String(municipio.id),

            clima

        );

        ultimaConsulta = new Date();

        atualizarMarcadores();

        atualizarIndicadores();

        if (
            consultaAtual !== identificadorConsulta
        ) {
            return;
        }

        preencherPainelMunicipio(clima);

        definirTexto(

            elementos.mensagemMunicipio,

            ""

        );

        elementos.municipioDados.hidden = false;

    } catch (erro) {

        if (
            consultaAtual !== identificadorConsulta
        ) {
            return;
        }

        console.error(

            "Erro ao consultar município:",

            erro

        );

        const climaSalvo =
            dadosMeteorologicos.get(
                String(municipio.id)
            );

        if (climaSalvo) {

            preencherPainelMunicipio(climaSalvo);

            elementos.municipioDados.hidden = false;

            definirTexto(

                elementos.mensagemMunicipio,

                "Exibindo os últimos dados disponíveis. Não foi possível atualizar."

            );

        } else {

            definirTexto(

                elementos.mensagemMunicipio,

                "Não foi possível consultar este município. Tente novamente."

            );

        }

    } finally {

        if (
            consultaAtual === identificadorConsulta
        ) {

            elementos.painelMunicipio.setAttribute(

                "aria-busy",

                "false"

            );

        }

    }

}


/* =========================================
   PREENCHER PAINEL METEOROLÓGICO
========================================= */

function preencherPainelMunicipio(clima) {

    const condicao = obterCondicao(

        clima.weather_code,

        clima.is_day

    );

    definirTexto(

        elementos.temperatura,

        formatarMedida(
            clima.temperature_2m,
            "°C",
            1
        )

    );

    definirTexto(

        elementos.condicao,

        condicao.descricao

    );

    definirTexto(

        elementos.sensacao,

        formatarMedida(
            clima.apparent_temperature,
            "°C",
            1
        )

    );

    definirTexto(

        elementos.umidade,

        formatarMedida(
            clima.relative_humidity_2m,
            "%"
        )

    );

    definirTexto(

        elementos.vento,

        formatarMedida(
            clima.wind_speed_10m,
            "km/h",
            1
        )

    );

    definirTexto(

        elementos.rajadas,

        formatarMedida(
            clima.wind_gusts_10m,
            "km/h",
            1
        )

    );

    definirTexto(

        elementos.precipitacao,

        formatarMedida(
            clima.precipitation,
            "mm",
            1
        )

    );

    definirTexto(

        elementos.pressao,

        formatarMedida(
            clima.pressure_msl,
            "hPa",
            1
        )

    );

    definirTexto(

        elementos.municipioAtualizacao,

        clima.time

            ? `Referência dos dados: ${formatarData(
                clima.time
            )}`

            : "Horário indisponível"

    );

}


/* =========================================
   CONSULTAR API RAINVIEWER
========================================= */

async function carregarRadar() {

    if (atualizandoRadar) {
        return;
    }

    atualizandoRadar = true;

    elementos.radarAtualizar.disabled = true;

    mostrarStatusRadar(
        "Consultando imagens de radar..."
    );

    const controlador = new AbortController();

    const limite = setTimeout(

        () => controlador.abort(),

        15000

    );

    try {

        const resposta = await fetch(

            CONFIG.radarAPI,

            {

                cache: "no-cache",

                signal: controlador.signal

            }

        );

        if (!resposta.ok) {

            throw new Error(

                `Erro HTTP ${resposta.status}`

            );

        }

        const dados = await resposta.json();

        const registros = dados.radar?.past;

        if (
            !Array.isArray(registros) ||
            registros.length === 0 ||
            !dados.host
        ) {

            throw new Error(

                "Nenhum registro de radar disponível."

            );

        }

        const novosRegistros = registros.filter(

            registro =>

                Number.isFinite(registro.time) &&

                typeof registro.path === "string"

        ).sort(

            (a, b) => a.time - b.time

        );

        if (novosRegistros.length === 0) {

            throw new Error(

                "Registros de radar inválidos."

            );

        }

        pausarRadar();

        servidorRadar = dados.host;

        registrosRadar = novosRegistros;

        indiceRadar = registrosRadar.length - 1;

        elementos.radarTempo.min = 0;

        elementos.radarTempo.max =

            registrosRadar.length - 1;

        elementos.radarTempo.value = indiceRadar;

        elementos.radarTempo.disabled = false;

        elementos.radarAnterior.disabled = false;

        elementos.radarProximo.disabled = false;

        elementos.radarReproduzir.disabled = false;

        exibirRegistroRadar(indiceRadar);

        console.log(

            `${registrosRadar.length} registros RainViewer carregados.`

        );

    } catch (erro) {

        console.error(

            "Erro ao carregar RainViewer:",

            erro

        );

        mostrarStatusRadar(

            registrosRadar.length > 0

                ? "Falha na atualização. Mantendo registros anteriores."

                : "Radar temporariamente indisponível.",

            true

        );

    } finally {

        clearTimeout(limite);

        atualizandoRadar = false;

        elementos.radarAtualizar.disabled = false;

    }

}


/* =========================================
   EXIBIR IMAGEM REAL DO RADAR
========================================= */

function exibirRegistroRadar(indice) {

    if (
        !mapa ||
        registrosRadar.length === 0
    ) {
        return;
    }

    indiceRadar = (

        indice + registrosRadar.length

    ) % registrosRadar.length;

    const registro = registrosRadar[indiceRadar];

    const url =

        `${servidorRadar}${registro.path}` +

        "/256/{z}/{x}/{y}/2/1_0.png";

    if (camadaRadar) {

        mapa.removeLayer(camadaRadar);

    }

    const novaCamada = L.tileLayer(url, {

        pane: "radarPane",

        tileSize: 256,

        opacity:

            Number(elementos.transparencia.value) /
            100,

        maxNativeZoom: 7,

        maxZoom: CONFIG.zoomMaximo,

        updateWhenIdle: true,

        attribution:

            '<a href="https://www.rainviewer.com/">RainViewer</a>'

    });

    camadaRadar = novaCamada;

    let errosImagem = 0;

    let imagensCarregadas = 0;

    novaCamada.on("tileload", () => {

        imagensCarregadas++;

    });

    novaCamada.on("tileerror", erro => {

        errosImagem++;

        console.warn(

            "Falha ao carregar bloco do radar:",

            erro.tile?.src

        );

    });

    novaCamada.on("load", () => {

        if (camadaRadar !== novaCamada) {
            return;
        }

        if (
            errosImagem > 0 &&
            imagensCarregadas === 0
        ) {

            mostrarStatusRadar(

                "Não foi possível carregar as imagens do radar.",

                true

            );

        } else if (errosImagem > 0) {

            mostrarStatusRadar(

                "Radar parcialmente carregado.",

                true

            );

        } else {

            mostrarStatusRadar(

                "Imagens de radar carregadas"

            );

        }

    });

    if (elementos.exibirRadar.checked) {

        mostrarStatusRadar(
            "Carregando imagens..."
        );

        novaCamada.addTo(mapa);

    } else {

        mostrarStatusRadar(
            "Camada de radar ocultada"
        );

    }

    elementos.radarTempo.value = indiceRadar;

    definirTexto(

        elementos.radarHorario,

        `${formatarHorarioRadar(registro.time)} — Quadro ${indiceRadar + 1} de ${registrosRadar.length}`

    );

}


/* =========================================
   REPRODUZIR RADAR
========================================= */

function reproduzirRadar() {

    if (
        registrosRadar.length === 0 ||
        !elementos.exibirRadar.checked
    ) {
        return;
    }

    if (reproduzindo) {

        pausarRadar();

        return;

    }

    reproduzindo = true;

    elementos.radarReproduzir.textContent =
        "Pausar";

    elementos.radarReproduzir.setAttribute(

        "aria-pressed",

        "true"

    );

    iniciarTemporizadorRadar();

}


/* =========================================
   TEMPORIZADOR DA ANIMAÇÃO
========================================= */

function iniciarTemporizadorRadar() {

    clearInterval(temporizadorRadar);

    const velocidade =

        Number(elementos.velocidade.value) ||

        CONFIG.velocidadeInicial;

    temporizadorRadar = setInterval(() => {

        exibirRegistroRadar(indiceRadar + 1);

    }, velocidade);

}


/* =========================================
   PAUSAR RADAR
========================================= */

function pausarRadar() {

    clearInterval(temporizadorRadar);

    temporizadorRadar = null;

    reproduzindo = false;

    elementos.radarReproduzir.textContent =
        "Reproduzir";

    elementos.radarReproduzir.setAttribute(

        "aria-pressed",

        "false"

    );

}


/* =========================================
   ALTERAR OPACIDADE
========================================= */

function alterarOpacidade() {

    const valor = Number(

        elementos.transparencia.value

    );

    definirTexto(

        elementos.transparenciaValor,

        `${valor}%`

    );

    if (camadaRadar) {

        camadaRadar.setOpacity(valor / 100);

    }

}


/* =========================================
   EXIBIR OU OCULTAR RADAR
========================================= */

function alternarRadar() {

    if (!camadaRadar) {
        return;
    }

    if (elementos.exibirRadar.checked) {

        exibirRegistroRadar(indiceRadar);

    } else {

        pausarRadar();

        mapa.removeLayer(camadaRadar);

        mostrarStatusRadar(

            "Camada de radar ocultada"

        );

    }

}


/* =========================================
   EXIBIR OU OCULTAR MUNICÍPIOS
========================================= */

function alternarMunicipios() {

    if (elementos.exibirMunicipios.checked) {

        camadaMunicipios.addTo(mapa);

    } else {

        mapa.removeLayer(camadaMunicipios);

    }

    atualizarIndicadores();

}


/* =========================================
   EVENTOS DOS CONTROLES
========================================= */

function configurarEventos() {

    elementos.formulario.addEventListener(

        "submit",

        pesquisarMunicipio

    );

    elementos.camada.addEventListener(

        "change",

        () => {

            atualizarMarcadores();

            atualizarLegenda();

        }

    );

    elementos.filtro.addEventListener(

        "change",

        aplicarFiltros

    );

    elementos.centralizar.addEventListener(

        "click",

        centralizarMapa

    );

    elementos.atualizar.addEventListener(

        "click",

        atualizarCondicoes

    );

    elementos.radarAtualizar.addEventListener(

        "click",

        carregarRadar

    );

    elementos.radarReproduzir.addEventListener(

        "click",

        reproduzirRadar

    );

    elementos.radarAnterior.addEventListener(

        "click",

        () => {

            pausarRadar();

            exibirRegistroRadar(indiceRadar - 1);

        }

    );

    elementos.radarProximo.addEventListener(

        "click",

        () => {

            pausarRadar();

            exibirRegistroRadar(indiceRadar + 1);

        }

    );

    elementos.radarTempo.addEventListener(

        "input",

        () => {

            pausarRadar();

            exibirRegistroRadar(

                Number(elementos.radarTempo.value)

            );

        }

    );

    elementos.transparencia.addEventListener(

        "input",

        alterarOpacidade

    );

    elementos.velocidade.addEventListener(

        "change",

        () => {

            if (reproduzindo) {

                iniciarTemporizadorRadar();

            }

        }

    );

    elementos.exibirRadar.addEventListener(

        "change",

        alternarRadar

    );

    elementos.exibirMunicipios.addEventListener(

        "change",

        alternarMunicipios

    );

}


/* =========================================
   ATUALIZAÇÃO AUTOMÁTICA
========================================= */

function configurarAtualizacaoAutomatica() {

    setInterval(() => {

        if (!document.hidden) {

            carregarRadar();

        }

    }, CONFIG.intervaloAtualizacao);

    setInterval(() => {

        if (!document.hidden) {

            atualizarCondicoes();

        }

    }, CONFIG.intervaloAtualizacao);

    document.addEventListener(

        "visibilitychange",

        () => {

            if (document.hidden) {

                pausarRadar();

            }

        }

    );

}


/* =========================================
   INICIALIZAÇÃO DO PORTAL
========================================= */

async function inicializarRadar() {

    console.log(

        "Inicializando radar meteorológico Tempo SP..."

    );

    try {

        const elementosAusentes = Object.entries(

            elementos

        ).filter(

            ([chave, elemento]) => !elemento

        ).map(

            ([chave]) => chave

        );

        if (elementosAusentes.length > 0) {

            throw new Error(

                `Elementos HTML ausentes: ${elementosAusentes.join(", ")}`

            );

        }

        inicializarMapa();

        configurarEventos();

        alterarOpacidade();

        configurarAtualizacaoAutomatica();

        await Promise.allSettled([

            carregarRadar(),

            (async () => {

                try {

                    await inicializarMunicipios();

                    await atualizarCondicoes();

                } catch (erro) {

                    console.error(

                        "Erro ao carregar municípios:",

                        erro

                    );

                    mostrarMensagemMapa(

                        "Não foi possível carregar os municípios.",

                        true

                    );

                }

            })()

        ]);

        mapa.invalidateSize();

        console.log(

            "Inicialização do radar concluída."

        );

    } catch (erro) {

        console.error(

            "Erro na inicialização do radar:",

            erro

        );

        if (elementos.mensagemMapa) {

            mostrarMensagemMapa(

                `Erro ao inicializar o mapa: ${erro.message}`,

                true

            );

        }

    }

}


/* =========================================
   EXECUTAR A APLICAÇÃO
========================================= */

if (document.readyState === "loading") {

    document.addEventListener(

        "DOMContentLoaded",

        inicializarRadar,

        { once: true }

    );

} else {

    inicializarRadar();

}
