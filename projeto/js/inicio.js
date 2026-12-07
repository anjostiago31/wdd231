
// ==========================================
// TEMPO SP - PÁGINA INICIAL
// ==========================================

// ==========================================
// IMPORTAÇÃO DOS MÓDULOS
// ==========================================

import {

    carregarMunicipios,
    consultarClima,
    consultarMunicipios,
    obterCondicao,
    obterDirecaoVento,
    formatarNumero,
    formatarData,
    obterDiaSemana

} from "./api.js";

// ==========================================
// CONFIGURAÇÕES
// ==========================================

const INTERVALO_ATUALIZACAO = 15 * 60 * 1000;

const TOTAL_MUNICIPIOS_SP = 645;

const LIMITE_DESTAQUES = 20;

const CODIGO_CAPITAL = 3550308;

// ==========================================
// ELEMENTOS DA PÁGINA
// ==========================================

const previsaoDias =
    document.querySelector("#previsao-dias");

const listaMunicipios =
    document.querySelector("#lista-municipios");

const mensagemClima =
    document.querySelector("#mensagem-clima");

const modal =
    document.querySelector("#modal-municipio");

const modalTitulo =
    document.querySelector("#modal-titulo");

const modalConteudo =
    document.querySelector("#modal-conteudo");

const fecharModal =
    document.querySelector("#fechar-modal");

// ==========================================
// VARIÁVEIS GLOBAIS
// ==========================================

let municipios = [];

let municipiosDestaque = [];

let atualizando = false;

let consultaModal = 0;

// ==========================================
// FUNÇÃO AUXILIAR PARA ATUALIZAR TEXTOS
// ==========================================

function atualizarTexto(id, valor) {

    const elemento = document.getElementById(id);

    if (elemento) {

        elemento.textContent = valor;
    }
}

// ==========================================
// PROTEGER TEXTOS INSERIDOS NO HTML
// ==========================================

function escaparHTML(valor) {

    return String(valor ?? "").replace(
        /[&<>"']/g,
        caractere => ({

            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"

        })[caractere]
    );
}

// ==========================================
// SELECIONAR MUNICÍPIOS EM DESTAQUE
// ==========================================

function selecionarDestaques() {

    const ordemDestaques = [

        "São Paulo",
        "Garça",
        "Marília",
        "Bauru",
        "Jaú",
        "Campinas",
        "Ribeirão Preto",
        "São José do Rio Preto",
        "Presidente Prudente",
        "Araçatuba",
        "Sorocaba",
        "Santos",
        "São José dos Campos",
        "Taubaté",
        "Ubatuba",
        "Botucatu",
        "Araraquara",
        "São Carlos",
        "Franca",
        "Registro"

    ];

    const selecionados = municipios.filter(
        municipio => municipio.destaque === true
    );

    // Organizar os municípios conforme a ordem definida

    selecionados.sort((a, b) => {

        const indiceA = ordemDestaques.indexOf(a.nome);

        const indiceB = ordemDestaques.indexOf(b.nome);

        return (
            (indiceA === -1 ? Infinity : indiceA) -
            (indiceB === -1 ? Infinity : indiceB)
        ) || a.nome.localeCompare(b.nome, "pt-BR");
    });

    // Caso nenhum município esteja marcado como destaque

    if (selecionados.length === 0) {

        return ordemDestaques
            .map(nome => municipios.find(
                municipio => municipio.nome === nome
            ))
            .filter(Boolean)
            .slice(0, LIMITE_DESTAQUES);
    }

    return selecionados.slice(0, LIMITE_DESTAQUES);
}

// ==========================================
// ATUALIZAR CONDIÇÕES METEOROLÓGICAS ATUAIS
// ==========================================

function exibirClimaAtual(municipio, dados) {

    const clima = dados.current;

    if (!clima) {

        throw new Error(
            "Condições meteorológicas indisponíveis."
        );
    }

    const condicao = obterCondicao(
        clima.weather_code,
        clima.is_day
    );

    // Nome do município

    atualizarTexto(
        "cidade-atual",
        `${municipio.nome} - SP`
    );

    // Temperatura atual

    atualizarTexto(
        "temperatura-atual",
        `${formatarNumero(clima.temperature_2m)} °C`
    );

    // Condição meteorológica

    atualizarTexto(
        "condicao-atual",
        condicao.descricao
    );

    // Sensação térmica

    atualizarTexto(
        "sensacao-termica",
        `${formatarNumero(clima.apparent_temperature)} °C`
    );

    // Umidade relativa

    atualizarTexto(
        "umidade-atual",
        `${formatarNumero(clima.relative_humidity_2m)}%`
    );

    // Velocidade do vento

    atualizarTexto(
        "vento-atual",
        `${formatarNumero(clima.wind_speed_10m)} km/h`
    );

    // Direção do vento

    atualizarTexto(
        "direcao-vento",
        obterDirecaoVento(clima.wind_direction_10m)
    );

    // Precipitação

    atualizarTexto(
        "precipitacao-atual",
        `${formatarNumero(clima.precipitation, 1)} mm`
    );

    // Probabilidade máxima de chuva no dia

    atualizarTexto(
        "probabilidade-chuva",
        `${formatarNumero(
            dados.daily?.precipitation_probability_max?.[0]
        )}%`
    );

    // Ícone meteorológico

    const icone = document.querySelector("#icone-clima");

    if (icone) {

        icone.src = condicao.icone;

        icone.alt = "";
    }

    // Data e horário dos dados meteorológicos

    const atualizacao =
        document.querySelector("#atualizacao-clima");

    if (atualizacao) {

        atualizacao.textContent =
            formatarData(clima.time);

        if (clima.time) {

            atualizacao.dateTime = clima.time;
        }
    }

    if (mensagemClima) {

        mensagemClima.textContent = "";
    }
}

// ==========================================
// EXIBIR PREVISÃO DE SETE DIAS
// ==========================================

function exibirPrevisao(dados) {

    const previsao = dados.daily;

    if (!previsao || !Array.isArray(previsao.time)) {

        previsaoDias.innerHTML = `

            <p class="mensagem-erro">

                Previsão meteorológica indisponível.

            </p>
        `;

        return;
    }

    previsaoDias.innerHTML = previsao.time.map(
        (data, indice) => {

            const condicao = obterCondicao(
                previsao.weather_code[indice]
            );

            const dia = indice === 0
                ? "Hoje"
                : obterDiaSemana(data);

            return `

                <article class="dia-previsao">

                    <h3>${escaparHTML(dia)}</h3>

                    <p>
                        ${formatarData(data).slice(0, 5)}
                    </p>

                    <img
                        src="${condicao.icone}"
                        alt=""
                        width="48"
                        height="48"
                        loading="lazy">

                    <p>
                        ${condicao.descricao}
                    </p>

                    <div class="temperaturas-dia">

                        <span
                            class="temperatura-maxima"
                            title="Temperatura máxima">

                            ${formatarNumero(
                                previsao.temperature_2m_max[indice]
                            )}°

                        </span>

                        <span
                            class="temperatura-minima"
                            title="Temperatura mínima">

                            ${formatarNumero(
                                previsao.temperature_2m_min[indice]
                            )}°

                        </span>

                    </div>

                    <p class="chuva-dia">

                        Chuva:

                        ${formatarNumero(
                            previsao.precipitation_probability_max[indice]
                        )}%

                    </p>

                </article>
            `;

        }

    ).join("");
}

// ==========================================
// CRIAR CARTÕES DOS MUNICÍPIOS
// ==========================================

function criarCartaoMunicipio(municipio) {

    const clima = municipio.clima;

    const nome = escaparHTML(municipio.nome);

    const regiao = escaparHTML(
        municipio.regiao || "Estado de São Paulo"
    );

    // Tratamento de dados indisponíveis

    if (!clima) {

        return `

            <article class="municipio-card">

                <h3>${nome}</h3>

                <p class="municipio-regiao">
                    ${regiao}
                </p>

                <p class="mensagem-erro">

                    Dados meteorológicos indisponíveis.

                </p>

                <button
                    type="button"
                    class="botao"
                    data-municipio="${municipio.id}">

                    Consultar município

                </button>

            </article>
        `;
    }

    const condicao = obterCondicao(
        clima.weather_code,
        clima.is_day
    );

    return `

        <article class="municipio-card">

            <h3>${nome}</h3>

            <p class="municipio-regiao">
                ${regiao}
            </p>

            <div class="municipio-clima">

                <img
                    src="${condicao.icone}"
                    alt=""
                    width="60"
                    height="60"
                    loading="lazy">

                <span class="municipio-temperatura">

                    ${formatarNumero(
                        clima.temperature_2m
                    )} °C

                </span>

            </div>

            <p class="municipio-condicao">

                ${condicao.descricao}

            </p>

            <div class="municipio-detalhes">

                <span>

                    Umidade:

                    ${formatarNumero(
                        clima.relative_humidity_2m
                    )}%

                </span>

                <span>

                    Vento:

                    ${formatarNumero(
                        clima.wind_speed_10m
                    )} km/h

                </span>

            </div>

            <button
                type="button"
                class="botao"
                data-municipio="${municipio.id}"
                aria-label="Ver detalhes meteorológicos de ${nome}">

                Ver detalhes

            </button>

        </article>
    `;
}

// ==========================================
// EXIBIR MUNICÍPIOS EM DESTAQUE
// ==========================================

async function exibirMunicipios() {

    try {

        if (!municipiosDestaque.length) {

            throw new Error(
                "Nenhum município em destaque encontrado."
            );
        }

        listaMunicipios.setAttribute(
            "aria-busy",
            "true"
        );

        if (!listaMunicipios.querySelector(".municipio-card")) {

            listaMunicipios.innerHTML = `

                <p>

                    Consultando condições meteorológicas...

                </p>
            `;
        }

        // Consultar somente os municípios em destaque.
        // Os 645 municípios permanecem disponíveis
        // para pesquisas e consultas individuais.

        const resultados = await consultarMunicipios(
            municipiosDestaque
        );

        listaMunicipios.innerHTML = resultados
            .map(criarCartaoMunicipio)
            .join("");

        console.info(
            `Municípios em destaque: ${resultados.length}`
        );

    } catch (erro) {

        console.error(
            "Erro ao carregar municípios:",
            erro
        );

        if (!listaMunicipios.querySelector(".municipio-card")) {

            listaMunicipios.innerHTML = `

                <p class="mensagem-erro">

                    Não foi possível carregar os municípios.

                    Tente novamente mais tarde.

                </p>
            `;
        }

    } finally {

        listaMunicipios.setAttribute(
            "aria-busy",
            "false"
        );
    }
}

// ==========================================
// ABRIR MODAL DO MUNICÍPIO
// ==========================================

async function abrirModal(municipio) {

    const consultaAtual = ++consultaModal;

    modalTitulo.textContent =
        `${municipio.nome} - SP`;

    modalConteudo.innerHTML = `

        <p>

            Carregando informações meteorológicas...

        </p>
    `;

    modalConteudo.setAttribute(
        "aria-busy",
        "true"
    );

    if (!modal.open) {

        modal.showModal();
    }

    try {

        const dados = await consultarClima(

            municipio.latitude,

            municipio.longitude

        );

        // Impedir que uma consulta anterior substitua
        // as informações de outro município.

        if (
            consultaAtual !== consultaModal ||
            !modal.open
        ) {

            return;
        }

        const clima = dados.current;

        if (!clima) {

            throw new Error(
                "Dados meteorológicos indisponíveis."
            );
        }

        const condicao = obterCondicao(

            clima.weather_code,

            clima.is_day

        );

        modalConteudo.innerHTML = `

            <div class="clima-principal">

                <img
                    src="${condicao.icone}"
                    alt=""
                    width="100"
                    height="100">

                <p class="temperatura-atual">

                    ${formatarNumero(
                        clima.temperature_2m
                    )} °C

                </p>

                <p>
                    ${condicao.descricao}
                </p>

            </div>

            <dl>

                <div>

                    <dt>Sensação térmica</dt>

                    <dd>

                        ${formatarNumero(
                            clima.apparent_temperature
                        )} °C

                    </dd>

                </div>

                <div>

                    <dt>Umidade relativa</dt>

                    <dd>

                        ${formatarNumero(
                            clima.relative_humidity_2m
                        )}%

                    </dd>

                </div>

                <div>

                    <dt>Velocidade do vento</dt>

                    <dd>

                        ${formatarNumero(
                            clima.wind_speed_10m
                        )} km/h

                    </dd>

                </div>

                <div>

                    <dt>Direção do vento</dt>

                    <dd>

                        ${obterDirecaoVento(
                            clima.wind_direction_10m
                        )}

                    </dd>

                </div>

                <div>

                    <dt>Rajadas de vento</dt>

                    <dd>

                        ${formatarNumero(
                            clima.wind_gusts_10m
                        )} km/h

                    </dd>

                </div>

                <div>

                    <dt>Precipitação</dt>

                    <dd>

                        ${formatarNumero(
                            clima.precipitation, 1
                        )} mm

                    </dd>

                </div>

                <div>

                    <dt>
                        Pressão atmosférica ao nível do mar
                    </dt>

                    <dd>

                        ${formatarNumero(
                            clima.pressure_msl
                        )} hPa

                    </dd>

                </div>

                <div>

                    <dt>Cobertura de nuvens</dt>

                    <dd>

                        ${formatarNumero(
                            clima.cloud_cover
                        )}%

                    </dd>

                </div>

                <div>

                    <dt>Temperatura máxima hoje</dt>

                    <dd>

                        ${formatarNumero(
                            dados.daily?.temperature_2m_max?.[0]
                        )} °C

                    </dd>

                </div>

                <div>

                    <dt>Temperatura mínima hoje</dt>

                    <dd>

                        ${formatarNumero(
                            dados.daily?.temperature_2m_min?.[0]
                        )} °C

                    </dd>

                </div>

                <div>

                    <dt>Probabilidade de chuva hoje</dt>

                    <dd>

                        ${formatarNumero(
                            dados.daily?.precipitation_probability_max?.[0]
                        )}%

                    </dd>

                </div>

                <div>

                    <dt>Índice UV máximo hoje</dt>

                    <dd>

                        ${formatarNumero(
                            dados.daily?.uv_index_max?.[0], 1
                        )}

                    </dd>

                </div>

                <div>

                    <dt>Precipitação prevista hoje</dt>

                    <dd>

                        ${formatarNumero(
                            dados.daily?.precipitation_sum?.[0], 1
                        )} mm

                    </dd>

                </div>

                <div>

                    <dt>Nascer do sol</dt>

                    <dd>

                        ${dados.daily?.sunrise?.[0]?.split("T")[1] || "--"}

                    </dd>

                </div>

                <div>

                    <dt>Pôr do sol</dt>

                    <dd>

                        ${dados.daily?.sunset?.[0]?.split("T")[1] || "--"}

                    </dd>

                </div>

                <div>

                    <dt>Código IBGE</dt>

                    <dd>

                        ${municipio.id}

                    </dd>

                </div>

            </dl>

            <p class="ultima-atualizacao">

                Dados referentes a:

                ${formatarData(clima.time)}

            </p>

            <a
                href="previsao.html?municipio=${municipio.id}"
                class="botao">

                Ver previsão completa

            </a>
        `;

    } catch (erro) {

        console.error(
            "Erro ao consultar município:",
            erro
        );

        if (
            consultaAtual !== consultaModal ||
            !modal.open
        ) {

            return;
        }

        modalConteudo.innerHTML = `

            <p class="mensagem-erro">

                Não foi possível carregar os dados
                meteorológicos deste município.

                Tente novamente mais tarde.

            </p>
        `;

    } finally {

        if (consultaAtual === consultaModal) {

            modalConteudo.setAttribute(
                "aria-busy",
                "false"
            );
        }
    }
}

// ==========================================
// EVENTOS DOS CARTÕES DOS MUNICÍPIOS
// ==========================================

listaMunicipios.addEventListener("click", evento => {

    const botao = evento.target.closest(
        "[data-municipio]"
    );

    if (!botao) {

        return;
    }

    // Identificação pelo código IBGE

    const id = Number(botao.dataset.municipio);

    // Pesquisa na base completa dos 645 municípios

    const municipio = municipios.find(

        item => item.id === id

    );

    if (municipio) {

        abrirModal(municipio);
    }
});

// ==========================================
// FECHAR MODAL PELO BOTÃO
// ==========================================

fecharModal.addEventListener("click", () => {

    modal.close();
});

// ==========================================
// INVALIDAR CONSULTA AO FECHAR O MODAL
// ==========================================

modal.addEventListener("close", () => {

    consultaModal++;

    modalConteudo.setAttribute(
        "aria-busy",
        "false"
    );
});

// ==========================================
// FECHAR MODAL AO CLICAR FORA
// ==========================================

modal.addEventListener("click", evento => {

    if (evento.target !== modal) {

        return;
    }

    const limites = modal.getBoundingClientRect();

    const fora = (

        evento.clientX < limites.left ||

        evento.clientX > limites.right ||

        evento.clientY < limites.top ||

        evento.clientY > limites.bottom

    );

    if (fora) {

        modal.close();
    }
});

// ==========================================
// CARREGAR PAINEL METEOROLÓGICO PRINCIPAL
// ==========================================

async function carregarPainelPrincipal() {

    // Identificar automaticamente a capital paulista
    // utilizando a nova base de municípios.

    const municipioPrincipal = municipios.find(

        municipio => municipio.capital === true

    ) || municipios.find(

        municipio => municipio.id === CODIGO_CAPITAL

    ) || municipios.find(

        municipio => municipio.nome === "São Paulo"

    );

    if (!municipioPrincipal) {

        throw new Error(
            "Capital paulista não encontrada."
        );
    }

    try {

        const dados = await consultarClima(

            municipioPrincipal.latitude,

            municipioPrincipal.longitude

        );

        exibirClimaAtual(
            municipioPrincipal,
            dados
        );

        exibirPrevisao(dados);

    } catch (erro) {

        console.error(
            "Erro no painel principal:",
            erro
        );

        mensagemClima.textContent =

            "Não foi possível atualizar os dados meteorológicos.";

        // Preservar os últimos dados válidos,
        // caso já tenham sido carregados.

        if (!previsaoDias.querySelector(".dia-previsao")) {

            atualizarTexto(

                "condicao-atual",

                "Dados indisponíveis"

            );

            previsaoDias.innerHTML = `

                <p class="mensagem-erro">

                    Previsão temporariamente indisponível.

                </p>
            `;
        }
    }
}

// ==========================================
// ATUALIZAR CONTADORES DE MUNICÍPIOS
// ==========================================

function atualizarContadores() {

    atualizarTexto(

        "total-municipios",

        municipios.length

    );

    atualizarTexto(

        "total-destaques",

        municipiosDestaque.length

    );

    console.info(
        `Total de municípios cadastrados: ${municipios.length}`
    );

    console.info(
        `Total de municípios em destaque: ${municipiosDestaque.length}`
    );

    if (municipios.length !== TOTAL_MUNICIPIOS_SP) {

        console.warn(

            `A base deveria conter ${TOTAL_MUNICIPIOS_SP} municípios.`

        );
    }
}

// ==========================================
// ATUALIZAÇÃO AUTOMÁTICA DA PÁGINA
// ==========================================

async function atualizarPagina() {

    if (atualizando) {

        return;
    }

    atualizando = true;

    try {

        await Promise.allSettled([

            carregarPainelPrincipal(),

            exibirMunicipios()

        ]);

    } finally {

        atualizando = false;
    }
}

// ==========================================
// INICIALIZAR PÁGINA
// ==========================================

async function iniciarPagina() {

    try {

        console.info(
            "Inicializando o portal Tempo SP..."
        );

        // Carregar a base completa dos municípios

        municipios = await carregarMunicipios();

        if (
            !Array.isArray(municipios) ||
            municipios.length === 0
        ) {

            throw new Error(
                "Base de municípios inválida ou vazia."
            );
        }

        // Selecionar somente os municípios em destaque

        municipiosDestaque = selecionarDestaques();

        // Atualizar contadores

        atualizarContadores();

        // Carregar informações meteorológicas

        await atualizarPagina();

        // Atualizar automaticamente a cada 15 minutos

        setInterval(() => {

            if (!document.hidden) {

                atualizarPagina();
            }

        }, INTERVALO_ATUALIZACAO);

        console.info(
            "Portal Tempo SP inicializado."
        );

    } catch (erro) {

        console.error(
            "Erro na inicialização:",
            erro
        );

        mensagemClima.textContent =

            "Não foi possível inicializar o painel meteorológico.";

        atualizarTexto(

            "condicao-atual",

            "Dados indisponíveis"

        );

        previsaoDias.innerHTML = `

            <p class="mensagem-erro">

                Previsão indisponível.

            </p>
        `;

        listaMunicipios.innerHTML = `

            <p class="mensagem-erro">

                Não foi possível carregar a base de municípios.

            </p>
        `;
    }
}

// ==========================================
// EXECUTAR INICIALIZAÇÃO
// ==========================================

iniciarPagina();
