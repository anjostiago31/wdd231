
/* =========================================
   TEMPO SP - API METEOROLÓGICA

   Fonte: Open-Meteo
   https://open-meteo.com/
========================================= */

/* =========================================
   CONFIGURAÇÕES
========================================= */

const API_URL =
    "https://api.open-meteo.com/v1/forecast";

const FUSO_HORARIO = "America/Sao_Paulo";

const TEMPO_CACHE = 10 * 60 * 1000;

const TEMPO_LIMITE = 15000;

const LIMITE_LOTE = 20;

const cacheClima = new Map();

let cacheMunicipios = null;

/* =========================================
   VARIÁVEIS METEOROLÓGICAS ATUAIS
========================================= */

const VARIAVEIS_ATUAIS = [

    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "is_day",
    "precipitation",
    "weather_code",
    "cloud_cover",
    "pressure_msl",
    "wind_speed_10m",
    "wind_direction_10m",
    "wind_gusts_10m"

];

/* =========================================
   VARIÁVEIS METEOROLÓGICAS HORÁRIAS
========================================= */

const VARIAVEIS_HORARIAS = [

    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "precipitation_probability",
    "precipitation",
    "rain",
    "weather_code",
    "cloud_cover",
    "pressure_msl",
    "wind_speed_10m",
    "wind_direction_10m",
    "wind_gusts_10m",
    "uv_index",
    "is_day"

];

/* =========================================
   VARIÁVEIS METEOROLÓGICAS DIÁRIAS
========================================= */

const VARIAVEIS_DIARIAS = [

    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "apparent_temperature_max",
    "apparent_temperature_min",
    "sunrise",
    "sunset",
    "daylight_duration",
    "uv_index_max",
    "precipitation_sum",
    "precipitation_probability_max",
    "wind_speed_10m_max",
    "wind_gusts_10m_max",
    "wind_direction_10m_dominant"

];

/* =========================================
   REQUISIÇÃO COM TEMPO LIMITE
========================================= */

async function requisitarJSON(url) {

    const controlador = new AbortController();

    const temporizador = setTimeout(() => {

        controlador.abort();

    }, TEMPO_LIMITE);

    try {

        const resposta = await fetch(url, {

            signal: controlador.signal

        });

        if (!resposta.ok) {

            if (resposta.status === 429) {

                throw new Error(
                    "Limite de consultas atingido. " +
                    "Aguarde alguns instantes e tente novamente."
                );

            }

            throw new Error(
                `Erro na requisição: ${resposta.status}`
            );

        }

        const dados = await resposta.json();

        if (dados.error) {

            throw new Error(
                dados.reason ||
                "Não foi possível obter os dados."
            );

        }

        return dados;

    } catch (erro) {

        if (erro.name === "AbortError") {

            throw new Error(
                "O servidor demorou para responder. " +
                "Tente novamente."
            );

        }

        throw erro;

    } finally {

        clearTimeout(temporizador);

    }

}

/* =========================================
   CARREGAR OS 645 MUNICÍPIOS
========================================= */

export async function carregarMunicipios() {

    if (cacheMunicipios !== null) {

        return cacheMunicipios;

    }

    const url = new URL(
        "../dados/municipios.json",
        import.meta.url
    );

    const dados = await requisitarJSON(url);

    if (!Array.isArray(dados)) {

        throw new Error(
            "O arquivo de municípios possui formato inválido."
        );

    }

    const municipios = dados.filter(municipio => {

        return (

            municipio.id !== undefined &&
            typeof municipio.nome === "string" &&
            Number.isFinite(municipio.latitude) &&
            Number.isFinite(municipio.longitude)

        );

    });

    municipios.sort((a, b) => {

        return a.nome.localeCompare(
            b.nome,
            "pt-BR"
        );

    });

    if (municipios.length !== 645) {

        console.warn(
            `Foram carregados ${municipios.length} municípios. ` +
            "O total esperado é 645."
        );

    }

    cacheMunicipios = municipios;

    return cacheMunicipios;

}

/* =========================================
   VALIDAR COORDENADAS GEOGRÁFICAS
========================================= */

function validarCoordenadas(latitude, longitude) {

    if (

        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180

    ) {

        throw new Error(
            "Coordenadas geográficas inválidas."
        );

    }

}

/* =========================================
   GERENCIAMENTO DO CACHE
========================================= */

function obterChaveCache(latitude, longitude) {

    return `${latitude},${longitude}`;

}

function consultarCache(chave) {

    const registro = cacheClima.get(chave);

    if (!registro) {

        return null;

    }

    const tempoDecorrido =
        Date.now() - registro.horario;

    if (tempoDecorrido >= TEMPO_CACHE) {

        cacheClima.delete(chave);

        return null;

    }

    return registro.dados;

}

function salvarCache(chave, dados) {

    cacheClima.set(chave, {

        horario: Date.now(),
        dados

    });

}

/* =========================================
   LIMPAR CACHE METEOROLÓGICO
========================================= */

export function limparCacheClima() {

    cacheClima.clear();

}

/* =========================================
   CONSULTAR PREVISÃO COMPLETA

   - Condições atuais
   - Previsão horária
   - Previsão de sete dias
========================================= */

export async function consultarClima(

    latitude,
    longitude,
    forcarAtualizacao = false

) {

    validarCoordenadas(latitude, longitude);

    const chave = obterChaveCache(
        latitude,
        longitude
    );

    if (!forcarAtualizacao) {

        const dadosCache = consultarCache(chave);

        if (dadosCache) {

            return dadosCache;

        }

    }

    const parametros = new URLSearchParams({

        latitude: latitude.toString(),

        longitude: longitude.toString(),

        current: VARIAVEIS_ATUAIS.join(","),

        hourly: VARIAVEIS_HORARIAS.join(","),

        daily: VARIAVEIS_DIARIAS.join(","),

        timezone: FUSO_HORARIO,

        temperature_unit: "celsius",

        wind_speed_unit: "kmh",

        precipitation_unit: "mm",

        forecast_days: "7"

    });

    const url = `${API_URL}?${parametros}`;

    const dados = await requisitarJSON(url);

    if (!dados.current || !dados.daily) {

        throw new Error(
            "Os dados meteorológicos recebidos estão incompletos."
        );

    }

    salvarCache(chave, dados);

    return dados;

}

/* =========================================
   CONSULTAR MUNICÍPIO PELO CÓDIGO IBGE
========================================= */

export async function consultarMunicipioPorId(

    id,
    forcarAtualizacao = false

) {

    const municipios = await carregarMunicipios();

    const municipio = municipios.find(item => {

        return String(item.id) === String(id);

    });

    if (!municipio) {

        throw new Error(
            "Município não encontrado."
        );

    }

    const clima = await consultarClima(

        municipio.latitude,
        municipio.longitude,
        forcarAtualizacao

    );

    return {

        municipio,
        clima

    };

}

/* =========================================
   CONSULTAR VÁRIOS MUNICÍPIOS

   Utilizado pela página inicial.

   Consulta somente as condições atuais,
   reduzindo o volume de dados transferidos.
========================================= */

export async function consultarMunicipios(municipios) {

    if (

        !Array.isArray(municipios) ||
        municipios.length === 0

    ) {

        return [];

    }

    const resultados = [];

    for (

        let inicio = 0;
        inicio < municipios.length;
        inicio += LIMITE_LOTE

    ) {

        const lote = municipios.slice(

            inicio,
            inicio + LIMITE_LOTE

        );

        lote.forEach(municipio => {

            validarCoordenadas(

                municipio.latitude,
                municipio.longitude

            );

        });

        const latitudes = lote.map(municipio => {

            return municipio.latitude;

        }).join(",");

        const longitudes = lote.map(municipio => {

            return municipio.longitude;

        }).join(",");

        const parametros = new URLSearchParams({

            latitude: latitudes,

            longitude: longitudes,

            current: VARIAVEIS_ATUAIS.join(","),

            timezone: FUSO_HORARIO,

            temperature_unit: "celsius",

            wind_speed_unit: "kmh",

            precipitation_unit: "mm",

            forecast_days: "1"

        });

        const url = `${API_URL}?${parametros}`;

        const resposta = await requisitarJSON(url);

        const dados = Array.isArray(resposta)

            ? resposta

            : [resposta];

        if (dados.length !== lote.length) {

            throw new Error(
                "Quantidade de resultados meteorológicos inválida."
            );

        }

        lote.forEach((municipio, indice) => {

            const informacoes = dados[indice];

            resultados.push({

                ...municipio,

                clima: informacoes.current || null,

                unidades: informacoes.current_units || {}

            });

        });

    }

    return resultados;

}

/* =========================================
   CONSULTAR MUNICÍPIOS EM DESTAQUE
========================================= */

export async function consultarMunicipiosDestaque() {

    const municipios = await carregarMunicipios();

    const destaques = municipios.filter(municipio => {

        return municipio.destaque === true;

    });

    return consultarMunicipios(destaques);

}

/* =========================================
   NORMALIZAR TEXTO

   Permite pesquisar sem acentos.

   Exemplo:
   Garça = garca
   São Paulo = sao paulo
========================================= */

export function normalizarTexto(texto) {

    return String(texto ?? "")

        .normalize("NFD")

        .replace(/[\u0300-\u036f]/g, "")

        .toLowerCase()

        .trim();

}

/* =========================================
   PESQUISAR MUNICÍPIOS
========================================= */

export async function pesquisarMunicipios(termo) {

    const municipios = await carregarMunicipios();

    const pesquisa = normalizarTexto(termo);

    if (!pesquisa) {

        return municipios;

    }

    return municipios.filter(municipio => {

        return normalizarTexto(municipio.nome)

            .includes(pesquisa);

    });

}

/* =========================================
   CONDIÇÕES METEOROLÓGICAS

   Códigos meteorológicos WMO utilizados
   pela Open-Meteo.
========================================= */

export function obterCondicao(codigo, dia = 1) {

    const periodoDiurno = Number(dia) === 1;

    const condicoes = {

        0: {

            descricao: periodoDiurno
                ? "Céu limpo"
                : "Noite de céu limpo",

            icone: periodoDiurno
                ? "ensolarado"
                : "noite-limpa"

        },

        1: {

            descricao: periodoDiurno
                ? "Predominantemente ensolarado"
                : "Noite predominantemente limpa",

            icone: periodoDiurno
                ? "ensolarado"
                : "noite-limpa"

        },

        2: {

            descricao: "Parcialmente nublado",

            icone: periodoDiurno
                ? "parcialmente-nublado"
                : "noite-nublada"

        },

        3: {

            descricao: "Nublado",
            icone: "nublado"

        },

        45: {

            descricao: "Nevoeiro",
            icone: "nevoeiro"

        },

        48: {

            descricao: "Nevoeiro com formação de gelo",
            icone: "nevoeiro"

        },

        51: {

            descricao: "Garoa leve",
            icone: "garoa"

        },

        53: {

            descricao: "Garoa moderada",
            icone: "garoa"

        },

        55: {

            descricao: "Garoa intensa",
            icone: "garoa"

        },

        56: {

            descricao: "Garoa congelante leve",
            icone: "garoa"

        },

        57: {

            descricao: "Garoa congelante intensa",
            icone: "garoa"

        },

        61: {

            descricao: "Chuva leve",
            icone: "chuva"

        },

        63: {

            descricao: "Chuva moderada",
            icone: "chuva"

        },

        65: {

            descricao: "Chuva forte",
            icone: "chuva-forte"

        },

        66: {

            descricao: "Chuva congelante leve",
            icone: "chuva"

        },

        67: {

            descricao: "Chuva congelante intensa",
            icone: "chuva-forte"

        },

        71: {

            descricao: "Neve leve",
            icone: "neve"

        },

        73: {

            descricao: "Neve moderada",
            icone: "neve"

        },

        75: {

            descricao: "Neve intensa",
            icone: "neve"

        },

        77: {

            descricao: "Grãos de neve",
            icone: "neve"

        },

        80: {

            descricao: "Pancadas de chuva leves",
            icone: "chuva"

        },

        81: {

            descricao: "Pancadas de chuva moderadas",
            icone: "chuva"

        },

        82: {

            descricao: "Pancadas de chuva fortes",
            icone: "chuva-forte"

        },

        85: {

            descricao: "Pancadas de neve leves",
            icone: "neve"

        },

        86: {

            descricao: "Pancadas de neve fortes",
            icone: "neve"

        },

        95: {

            descricao: "Tempestade",
            icone: "tempestade"

        },

        96: {

            descricao: "Tempestade com granizo leve",
            icone: "tempestade"

        },

        99: {

            descricao: "Tempestade com granizo forte",
            icone: "tempestade"

        }

    };

    const condicao =

        codigo !== null &&
        codigo !== undefined &&
        condicoes[Number(codigo)]

            ? condicoes[Number(codigo)]

            : {

                descricao: "Condição indisponível",
                icone: "nublado"

            };

    return {

        descricao: condicao.descricao,

        icone: `imagens/clima/${condicao.icone}.svg`

    };

}

/* =========================================
   DIREÇÃO DO VENTO
========================================= */

export function obterDirecaoVento(graus) {

    if (

        graus === null ||
        graus === undefined ||
        !Number.isFinite(Number(graus))

    ) {

        return "--";

    }

    const direcoes = [

        "N",
        "NNE",
        "NE",
        "ENE",
        "L",
        "ESE",
        "SE",
        "SSE",
        "S",
        "SSO",
        "SO",
        "OSO",
        "O",
        "ONO",
        "NO",
        "NNO"

    ];

    const angulo = (

        (Number(graus) % 360) + 360

    ) % 360;

    const indice = Math.round(

        angulo / 22.5

    ) % 16;

    return direcoes[indice];

}

/* =========================================
   CLASSIFICAÇÃO DO ÍNDICE UV
========================================= */

export function obterClassificacaoUV(valor) {

    if (

        valor === null ||
        valor === undefined ||
        !Number.isFinite(Number(valor)) ||
        Number(valor) < 0

    ) {

        return {

            descricao: "Indisponível",
            classe: "uv-indisponivel"

        };

    }

    const indice = Number(valor);

    if (indice < 3) {

        return {

            descricao: "Baixo",
            classe: "uv-baixo"

        };

    }

    if (indice < 6) {

        return {

            descricao: "Moderado",
            classe: "uv-moderado"

        };

    }

    if (indice < 8) {

        return {

            descricao: "Alto",
            classe: "uv-alto"

        };

    }

    if (indice < 11) {

        return {

            descricao: "Muito alto",
            classe: "uv-muito-alto"

        };

    }

    return {

        descricao: "Extremo",
        classe: "uv-extremo"

    };

}

/* =========================================
   FORMATAR NÚMEROS
========================================= */

export function formatarNumero(valor, casas = 0) {

    if (

        valor === null ||
        valor === undefined ||
        valor === "" ||
        !Number.isFinite(Number(valor))

    ) {

        return "--";

    }

    return Number(valor).toLocaleString(

        "pt-BR",

        {

            minimumFractionDigits: casas,

            maximumFractionDigits: casas

        }

    );

}

/* =========================================
   FORMATAR DATA

   Entrada: 2026-12-06
   Saída: 06/12/2026

   Entrada: 2026-12-06T18:30
   Saída: 06/12/2026 às 18:30
========================================= */

export function formatarData(data) {

    if (typeof data !== "string") {

        return "--";

    }

    const partes = data.match(

        /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/

    );

    if (!partes) {

        return "--";

    }

    const [, ano, mes, dia, horario] = partes;

    const dataFormatada = `${dia}/${mes}/${ano}`;

    if (horario) {

        return `${dataFormatada} às ${horario}`;

    }

    return dataFormatada;

}

/* =========================================
   FORMATAR HORÁRIO

   Entrada: 2026-12-06T18:30
   Saída: 18:30
========================================= */

export function formatarHora(data) {

    if (typeof data !== "string") {

        return "--:--";

    }

    const horario = data.match(

        /T(\d{2}:\d{2})/

    );

    return horario ? horario[1] : "--:--";

}

/* =========================================
   OBTER DIA DA SEMANA
========================================= */

export function obterDiaSemana(data) {

    if (typeof data !== "string") {

        return "--";

    }

    const partes = data.match(

        /^(\d{4})-(\d{2})-(\d{2})/

    );

    if (!partes) {

        return "--";

    }

    const [, ano, mes, dia] = partes;

    const dataUTC = new Date(

        Date.UTC(

            Number(ano),
            Number(mes) - 1,
            Number(dia)

        )

    );

    const dias = [

        "Dom",
        "Seg",
        "Ter",
        "Qua",
        "Qui",
        "Sex",
        "Sáb"

    ];

    return dias[dataUTC.getUTCDay()];

}

/* =========================================
   OBTER DATA CURTA

   Entrada: 2026-12-06
   Saída: 06/12
========================================= */

export function formatarDataCurta(data) {

    if (typeof data !== "string") {

        return "--";

    }

    const partes = data.match(

        /^(\d{4})-(\d{2})-(\d{2})/

    );

    if (!partes) {

        return "--";

    }

    const [, , mes, dia] = partes;

    return `${dia}/${mes}`;

}

/* =========================================
   CALCULAR DURAÇÃO DO DIA
========================================= */

export function calcularDuracaoDia(

    nascerSol,
    porSol

) {

    if (!nascerSol || !porSol) {

        return "--";

    }

    const inicio = Date.parse(

        `${nascerSol.slice(0, 16)}:00Z`

    );

    const fim = Date.parse(

        `${porSol.slice(0, 16)}:00Z`

    );

    if (

        !Number.isFinite(inicio) ||
        !Number.isFinite(fim) ||
        fim < inicio

    ) {

        return "--";

    }

    const minutosTotais = Math.floor(

        (fim - inicio) / 60000

    );

    const horas = Math.floor(

        minutosTotais / 60

    );

    const minutos = minutosTotais % 60;

    return `${horas}h ${String(minutos).padStart(2, "0")}min`;

}

/* =========================================
   FORMATAR DURAÇÃO EM SEGUNDOS
========================================= */

export function formatarDuracao(segundos) {

    if (

        segundos === null ||
        segundos === undefined ||
        !Number.isFinite(Number(segundos)) ||
        Number(segundos) < 0

    ) {

        return "--";

    }

    const minutosTotais = Math.floor(

        Number(segundos) / 60

    );

    const horas = Math.floor(

        minutosTotais / 60

    );

    const minutos = minutosTotais % 60;

    return `${horas}h ${String(minutos).padStart(2, "0")}min`;

}

/* =========================================
   OBTER PREVISÃO DAS PRÓXIMAS 24 HORAS
========================================= */

export function obterProximasHoras(

    dados,
    quantidade = 24

) {

    if (

        !dados?.hourly?.time ||
        !dados?.current?.time

    ) {

        return [];

    }

    const horarioAtual = dados.current.time;

    const horarios = dados.hourly;

    const indiceInicial = horarios.time.findIndex(hora => {

        return hora >= horarioAtual;

    });

    if (indiceInicial === -1) {

        return [];

    }

    const resultados = [];

    const limite = Math.min(

        indiceInicial + quantidade,

        horarios.time.length

    );

    for (

        let indice = indiceInicial;
        indice < limite;
        indice++

    ) {

        resultados.push({

            data: horarios.time[indice],

            temperatura:
                horarios.temperature_2m?.[indice] ?? null,

            sensacao:
                horarios.apparent_temperature?.[indice] ?? null,

            umidade:
                horarios.relative_humidity_2m?.[indice] ?? null,

            probabilidadeChuva:
                horarios.precipitation_probability?.[indice] ?? null,

            precipitacao:
                horarios.precipitation?.[indice] ?? null,

            codigo:
                horarios.weather_code?.[indice] ?? null,

            nuvens:
                horarios.cloud_cover?.[indice] ?? null,

            pressao:
                horarios.pressure_msl?.[indice] ?? null,

            vento:
                horarios.wind_speed_10m?.[indice] ?? null,

            direcaoVento:
                horarios.wind_direction_10m?.[indice] ?? null,

            rajadas:
                horarios.wind_gusts_10m?.[indice] ?? null,

            indiceUV:
                horarios.uv_index?.[indice] ?? null,

            dia:
                horarios.is_day?.[indice] ?? 1

        });

    }

    return resultados;

}

/* =========================================
   OBTER PREVISÃO DOS PRÓXIMOS SETE DIAS
========================================= */

export function obterPrevisaoDiaria(dados) {

    if (!dados?.daily?.time) {

        return [];

    }

    const diario = dados.daily;

    return diario.time.map((data, indice) => {

        return {

            data,

            codigo:
                diario.weather_code?.[indice] ?? null,

            temperaturaMaxima:
                diario.temperature_2m_max?.[indice] ?? null,

            temperaturaMinima:
                diario.temperature_2m_min?.[indice] ?? null,

            sensacaoMaxima:
                diario.apparent_temperature_max?.[indice] ?? null,

            sensacaoMinima:
                diario.apparent_temperature_min?.[indice] ?? null,

            nascerSol:
                diario.sunrise?.[indice] ?? null,

            porSol:
                diario.sunset?.[indice] ?? null,

            duracaoDia:
                diario.daylight_duration?.[indice] ?? null,

            indiceUV:
                diario.uv_index_max?.[indice] ?? null,

            precipitacao:
                diario.precipitation_sum?.[indice] ?? null,

            probabilidadeChuva:
                diario.precipitation_probability_max?.[indice] ?? null,

            ventoMaximo:
                diario.wind_speed_10m_max?.[indice] ?? null,

            rajadasMaximas:
                diario.wind_gusts_10m_max?.[indice] ?? null,

            direcaoVento:
                diario.wind_direction_10m_dominant?.[indice] ?? null

        };

    });

}
