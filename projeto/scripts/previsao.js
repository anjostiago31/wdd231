
/* =========================================
   TEMPO SP - PÁGINA DE PREVISÃO
========================================= */

/* =========================================
   IMPORTAÇÕES
========================================= */

import {

    carregarMunicipios,
    consultarClima,
    normalizarTexto,
    obterCondicao,
    obterDirecaoVento,
    obterClassificacaoUV,
    formatarNumero,
    formatarData,
    formatarHora,
    formatarDataCurta,
    formatarDuracao,
    calcularDuracaoDia,
    obterDiaSemana,
    obterProximasHoras,
    obterPrevisaoDiaria

} from "./api.js";

import {

    ehFavorito,
    alternarFavorito,
    removerFavorito,
    contarFavoritos,
    obterMunicipiosFavoritos

} from "./favoritos.js";

/* =========================================
   CONFIGURAÇÕES
========================================= */

const LIMITE_RESULTADOS = 12;

const MUNICIPIO_PADRAO = "São Paulo";

let municipios = [];

let municipioAtual = null;

let consultaAtual = 0;

/* =========================================
   ELEMENTOS DO DOM
========================================= */

const elementos = {

    totalMunicipios:
        document.querySelector("#total-municipios"),

    totalFavoritos:
        document.querySelector("#total-favoritos"),

    formulario:
        document.querySelector("#formulario-pesquisa"),

    pesquisa:
        document.querySelector("#pesquisa-municipio"),

    selecao:
        document.querySelector("#selecao-municipio"),

    limparPesquisa:
        document.querySelector("#limpar-pesquisa"),

    mensagemPesquisa:
        document.querySelector("#mensagem-pesquisa"),

    resultadosPesquisa:
        document.querySelector("#resultados-pesquisa"),

    listaFavoritos:
        document.querySelector("#lista-favoritos"),

    painel:
        document.querySelector("#painel-previsao"),

    mensagemPrevisao:
        document.querySelector("#mensagem-previsao"),

    botaoFavorito:
        document.querySelector("#botao-favorito"),

    atualizarPrevisao:
        document.querySelector("#atualizar-previsao"),

    listaHoraria:
        document.querySelector("#lista-previsao-horaria"),

    listaSemanal:
        document.querySelector("#lista-previsao-semanal"),

    graficoTemperaturas:
        document.querySelector("#grafico-temperaturas"),

    graficoPrecipitacao:
        document.querySelector("#grafico-precipitacao")

};

/* =========================================
   FUNÇÕES AUXILIARES
========================================= */

function definirTexto(id, valor) {

    const elemento = document.getElementById(id);

    if (elemento) {

        elemento.textContent = valor ?? "--";

    }

}

function criarElemento(tag, classe, texto) {

    const elemento = document.createElement(tag);

    if (classe) {

        elemento.className = classe;

    }

    if (texto !== undefined) {

        elemento.textContent = texto;

    }

    return elemento;

}

function criarBotao(texto, classe, acao) {

    const botao = criarElemento(

        "button",
        classe,
        texto

    );

    botao.type = "button";

    botao.addEventListener("click", acao);

    return botao;

}

function criarIcone(condicao, tamanho = 60) {

    const imagem = document.createElement("img");

    imagem.src = condicao.icone;

    imagem.alt = "";

    imagem.width = tamanho;

    imagem.height = tamanho;

    imagem.loading = "lazy";

    return imagem;

}

function formatarValor(valor, unidade, casas = 0) {

    const numero = formatarNumero(valor, casas);

    return numero === "--"

        ? "--"

        : `${numero} ${unidade}`;

}

/* =========================================
   MENSAGENS DA INTERFACE
========================================= */

function exibirMensagem(elemento, texto, tipo = "") {

    elemento.classList.remove(

        "mensagem-erro",
        "mensagem-sucesso",
        "mensagem-carregamento"

    );

    elemento.textContent = texto;

    if (tipo) {

        elemento.classList.add(
            `mensagem-${tipo}`
        );

    }

}

/* =========================================
   LOCALIZAR MUNICÍPIO PELO CÓDIGO IBGE
========================================= */

function localizarMunicipio(id) {

    return municipios.find(municipio => {

        return String(municipio.id) === String(id);

    });

}

/* =========================================
   PREENCHER SELECT DE MUNICÍPIOS
========================================= */

function preencherMunicipios(lista, idSelecionado = "") {

    const fragmento = document.createDocumentFragment();

    const opcaoInicial = document.createElement("option");

    opcaoInicial.value = "";

    opcaoInicial.textContent = lista.length

        ? "Selecione um município"

        : "Nenhum município encontrado";

    fragmento.appendChild(opcaoInicial);

    lista.forEach(municipio => {

        const opcao = document.createElement("option");

        opcao.value = String(municipio.id);

        opcao.textContent = `${municipio.nome} - SP`;

        fragmento.appendChild(opcao);

    });

    elementos.selecao.replaceChildren(fragmento);

    if (idSelecionado) {

        elementos.selecao.value = String(idSelecionado);

    }

}

/* =========================================
   PESQUISA INSTANTÂNEA
========================================= */

function pesquisarMunicipios() {

    const termo = normalizarTexto(

        elementos.pesquisa.value

    );

    elementos.resultadosPesquisa.replaceChildren();

    if (!termo) {

        preencherMunicipios(municipios);

        exibirMensagem(
            elementos.mensagemPesquisa,
            ""
        );

        return;

    }

    const encontrados = municipios.filter(municipio => {

        return normalizarTexto(municipio.nome)

            .includes(termo);

    });

    preencherMunicipios(encontrados);

    if (encontrados.length === 0) {

        exibirMensagem(

            elementos.mensagemPesquisa,

            "Nenhum município encontrado. Verifique o nome digitado.",

            "erro"

        );

        return;

    }

    exibirMensagem(

        elementos.mensagemPesquisa,

        `${encontrados.length} município(s) encontrado(s).`

    );

    const municipioExato = encontrados.find(municipio => {

        return normalizarTexto(municipio.nome) === termo;

    });

    if (municipioExato) {

        elementos.selecao.value = String(
            municipioExato.id
        );

    } else if (encontrados.length === 1) {

        elementos.selecao.value = String(
            encontrados[0].id
        );

    }

    const fragmento = document.createDocumentFragment();

    encontrados

        .slice(0, LIMITE_RESULTADOS)

        .forEach(municipio => {

            const cartao = criarElemento(

                "article",
                "resultado-municipio"

            );

            const identificacao = criarElemento("div");

            identificacao.append(

                criarElemento(
                    "strong",
                    "",
                    municipio.nome
                ),

                criarElemento(
                    "span",
                    "",
                    `SP | IBGE: ${municipio.id}`
                )

            );

            const botao = criarBotao(

                "Consultar",
                "botao",

                () => selecionarMunicipio(municipio)

            );

            botao.setAttribute(

                "aria-label",

                `Consultar previsão de ${municipio.nome}`

            );

            cartao.append(identificacao, botao);

            fragmento.appendChild(cartao);

        });

    if (encontrados.length > LIMITE_RESULTADOS) {

        fragmento.appendChild(

            criarElemento(

                "p",
                "",

                `Exibindo ${LIMITE_RESULTADOS} resultados. ` +
                "Utilize o campo de seleção para consultar os demais."

            )

        );

    }

    elementos.resultadosPesquisa.appendChild(fragmento);

}

/* =========================================
   LIMPAR PESQUISA
========================================= */

function limparPesquisa() {

    elementos.pesquisa.value = "";

    preencherMunicipios(municipios);

    elementos.resultadosPesquisa.replaceChildren();

    exibirMensagem(

        elementos.mensagemPesquisa,
        ""

    );

    elementos.pesquisa.focus();

}

/* =========================================
   SELECIONAR MUNICÍPIO
========================================= */

function selecionarMunicipio(municipio) {

    elementos.pesquisa.value = municipio.nome;

    preencherMunicipios(

        municipios,
        municipio.id

    );

    elementos.resultadosPesquisa.replaceChildren();

    exibirMensagem(

        elementos.mensagemPesquisa,
        ""

    );

    carregarPrevisao(municipio);

}

/* =========================================
   ATUALIZAR BOTÃO DE FAVORITOS
========================================= */

function atualizarBotaoFavorito() {

    if (!municipioAtual) {

        return;

    }

    const favorito = ehFavorito(
        municipioAtual.id
    );

    elementos.botaoFavorito.setAttribute(

        "aria-pressed",

        String(favorito)

    );

    elementos.botaoFavorito.textContent = favorito

        ? "Remover dos favoritos"

        : "Adicionar aos favoritos";

}

/* =========================================
   EXIBIR MUNICÍPIOS FAVORITOS
========================================= */

function exibirFavoritos() {

    elementos.totalFavoritos.textContent =
        contarFavoritos();

    elementos.listaFavoritos.replaceChildren();

    const favoritos = obterMunicipiosFavoritos(
        municipios
    );

    if (favoritos.length === 0) {

        elementos.listaFavoritos.appendChild(

            criarElemento(

                "p",
                "",

                "Nenhum município adicionado aos favoritos."

            )

        );

        return;

    }

    const fragmento = document.createDocumentFragment();

    favoritos.forEach(municipio => {

        const cartao = criarElemento(

            "article",
            "favorito-card"

        );

        const titulo = criarElemento(

            "h3",
            "",
            municipio.nome

        );

        const descricao = criarElemento(

            "p",
            "",

            `São Paulo | IBGE: ${municipio.id}`

        );

        const acoes = criarElemento(

            "div",
            "favorito-acoes"

        );

        const consultar = criarBotao(

            "Consultar",
            "botao",

            () => selecionarMunicipio(municipio)

        );

        consultar.setAttribute(

            "aria-label",

            `Consultar previsão de ${municipio.nome}`

        );

        const remover = criarBotao(

            "Remover",
            "remover-favorito",

            () => {

                const salvo = removerFavorito(
                    municipio.id
                );

                exibirFavoritos();

                atualizarBotaoFavorito();

                if (!salvo) {

                    exibirMensagem(

                        elementos.mensagemPesquisa,

                        "Não foi possível atualizar os favoritos no armazenamento local.",

                        "erro"

                    );

                }

            }

        );

        remover.setAttribute(

            "aria-label",

            `Remover ${municipio.nome} dos favoritos`

        );

        acoes.append(consultar, remover);

        cartao.append(titulo, descricao, acoes);

        fragmento.appendChild(cartao);

    });

    elementos.listaFavoritos.appendChild(fragmento);

}

/* =========================================
   ALTERNAR FAVORITO DO MUNICÍPIO ATUAL
========================================= */

function gerenciarFavorito() {

    if (!municipioAtual) {

        return;

    }

    const resultado = alternarFavorito(

        municipioAtual.id

    );

    atualizarBotaoFavorito();

    exibirFavoritos();

    if (!resultado.salvo) {

        exibirMensagem(

            elementos.mensagemPrevisao,

            "Não foi possível salvar a alteração permanentemente.",

            "erro"

        );

        return;

    }

    const mensagem = resultado.adicionado

        ? `${municipioAtual.nome} foi adicionado aos favoritos.`

        : `${municipioAtual.nome} foi removido dos favoritos.`;

    exibirMensagem(

        elementos.mensagemPrevisao,

        mensagem,

        "sucesso"

    );

}

/* =========================================
   IDENTIFICAÇÃO DO MUNICÍPIO
========================================= */

function exibirIdentificacao(municipio) {

    definirTexto(

        "municipio-nome",

        `${municipio.nome} - SP`

    );

    definirTexto(

        "municipio-localizacao",

        "Estado de São Paulo - Brasil"

    );

    definirTexto(

        "municipio-latitude",

        formatarNumero(municipio.latitude, 4)

    );

    definirTexto(

        "municipio-longitude",

        formatarNumero(municipio.longitude, 4)

    );

    definirTexto(

        "municipio-ibge",

        municipio.id

    );

}

/* =========================================
   CONDIÇÕES METEOROLÓGICAS ATUAIS
========================================= */

function exibirCondicoesAtuais(dados) {

    const atual = dados.current;

    const diario = dados.daily;

    const condicao = obterCondicao(

        atual.weather_code,

        atual.is_day

    );

    const icone = document.getElementById(
        "icone-clima"
    );

    icone.src = condicao.icone;

    icone.alt = "";

    definirTexto(

        "temperatura-atual",

        formatarValor(atual.temperature_2m, "°C", 1)

    );

    definirTexto(

        "condicao-atual",

        condicao.descricao

    );

    definirTexto(

        "sensacao-termica",

        formatarValor(atual.apparent_temperature, "°C", 1)

    );

    definirTexto(

        "umidade-atual",

        formatarValor(atual.relative_humidity_2m, "%")

    );

    definirTexto(

        "vento-atual",

        formatarValor(atual.wind_speed_10m, "km/h", 1)

    );

    definirTexto(

        "direcao-vento",

        obterDirecaoVento(atual.wind_direction_10m)

    );

    definirTexto(

        "rajadas-vento",

        formatarValor(atual.wind_gusts_10m, "km/h", 1)

    );

    definirTexto(

        "pressao-atmosferica",

        formatarValor(atual.pressure_msl, "hPa", 1)

    );

    definirTexto(

        "cobertura-nuvens",

        formatarValor(atual.cloud_cover, "%")

    );

    definirTexto(

        "precipitacao-atual",

        formatarValor(atual.precipitation, "mm", 1)

    );

    definirTexto(

        "probabilidade-chuva",

        formatarValor(
            diario.precipitation_probability_max?.[0],
            "%"
        )

    );

    definirTexto(

        "temperatura-maxima",

        formatarValor(
            diario.temperature_2m_max?.[0],
            "°C",
            1
        )

    );

    definirTexto(

        "temperatura-minima",

        formatarValor(
            diario.temperature_2m_min?.[0],
            "°C",
            1
        )

    );

    definirTexto(

        "precipitacao-prevista",

        formatarValor(
            diario.precipitation_sum?.[0],
            "mm",
            1
        )

    );

    const uv = diario.uv_index_max?.[0];

    const classificacaoUV = obterClassificacaoUV(uv);

    definirTexto(

        "indice-uv",

        `${formatarNumero(uv, 1)} - ${classificacaoUV.descricao}`

    );

    definirTexto(

        "atualizacao-clima",

        formatarData(atual.time)

    );

}

/* =========================================
   INFORMAÇÕES SOLARES
========================================= */

function exibirInformacoesSolares(dados) {

    const diario = dados.daily;

    const nascer = diario.sunrise?.[0];

    const por = diario.sunset?.[0];

    const duracao = diario.daylight_duration?.[0];

    definirTexto(

        "nascer-sol",

        formatarHora(nascer)

    );

    definirTexto(

        "por-sol",

        formatarHora(por)

    );

    definirTexto(

        "duracao-dia",

        duracao !== null && duracao !== undefined

            ? formatarDuracao(duracao)

            : calcularDuracaoDia(nascer, por)

    );

}

/* =========================================
   PREVISÃO PARA AS PRÓXIMAS 24 HORAS
========================================= */

function exibirPrevisaoHoraria(dados) {

    const horarios = obterProximasHoras(dados, 24);

    elementos.listaHoraria.replaceChildren();

    if (horarios.length === 0) {

        elementos.listaHoraria.appendChild(

            criarElemento(

                "p",
                "mensagem-erro",

                "Previsão horária indisponível."

            )

        );

        return;

    }

    const fragmento = document.createDocumentFragment();

    horarios.forEach(hora => {

        const condicao = obterCondicao(

            hora.codigo,
            hora.dia

        );

        const cartao = criarElemento(

            "article",
            "hora-previsao"

        );

        cartao.append(

            criarElemento(

                "h3",
                "",

                formatarHora(hora.data)

            ),

            criarElemento(

                "span",
                "data-previsao",

                formatarDataCurta(hora.data)

            ),

            criarIcone(condicao, 48),

            criarElemento(

                "strong",
                "hora-temperatura",

                formatarValor(hora.temperatura, "°C", 1)

            ),

            criarElemento(

                "p",
                "",

                condicao.descricao

            ),

            criarElemento(

                "span",
                "hora-chuva",

                `Chuva: ${formatarValor(hora.probabilidadeChuva, "%")}`

            ),

            criarElemento(

                "p",
                "",

                formatarValor(hora.precipitacao, "mm", 1)

            ),

            criarElemento(

                "span",
                "hora-vento",

                `Vento: ${formatarValor(hora.vento, "km/h", 1)}`

            )

        );

        fragmento.appendChild(cartao);

    });

    elementos.listaHoraria.appendChild(fragmento);

}

/* =========================================
   PREVISÃO PARA OS PRÓXIMOS SETE DIAS
========================================= */

function exibirPrevisaoSemanal(dados) {

    const dias = obterPrevisaoDiaria(dados);

    elementos.listaSemanal.replaceChildren();

    if (dias.length === 0) {

        elementos.listaSemanal.appendChild(

            criarElemento(

                "p",
                "mensagem-erro",

                "Previsão semanal indisponível."

            )

        );

        return;

    }

    const fragmento = document.createDocumentFragment();

    dias.forEach((dia, indice) => {

        const condicao = obterCondicao(
            dia.codigo
        );

        const cartao = criarElemento(

            "article",
            "dia-previsao"

        );

        const temperaturas = criarElemento(

            "div",
            "temperaturas-dia"

        );

        temperaturas.append(

            criarElemento(

                "span",
                "temperatura-maxima",

                `Máx. ${formatarValor(dia.temperaturaMaxima, "°C")}`

            ),

            criarElemento(

                "span",
                "temperatura-minima",

                `Mín. ${formatarValor(dia.temperaturaMinima, "°C")}`

            )

        );

        const detalhes = criarElemento(

            "div",
            "detalhes-dia"

        );

        detalhes.append(

            criarElemento(

                "span",
                "",

                `Volume: ${formatarValor(dia.precipitacao, "mm", 1)}`

            ),

            criarElemento(

                "span",
                "",

                `Vento máx.: ${formatarValor(dia.ventoMaximo, "km/h")}`

            ),

            criarElemento(

                "span",
                "",

                `Rajadas: ${formatarValor(dia.rajadasMaximas, "km/h")}`

            ),

            criarElemento(

                "span",
                "",

                `UV: ${formatarNumero(dia.indiceUV, 1)}`

            )

        );

        cartao.append(

            criarElemento(

                "h3",
                "",

                indice === 0

                    ? "Hoje"

                    : obterDiaSemana(dia.data)

            ),

            criarElemento(

                "span",
                "data-previsao",

                formatarDataCurta(dia.data)

            ),

            criarIcone(condicao),

            criarElemento(

                "p",
                "condicao-dia",

                condicao.descricao

            ),

            temperaturas,

            criarElemento(

                "p",
                "chuva-dia",

                `Chuva: ${formatarValor(dia.probabilidadeChuva, "%")}`

            ),

            detalhes

        );

        fragmento.appendChild(cartao);

    });

    elementos.listaSemanal.appendChild(fragmento);

}

/* =========================================
   CRIAR ELEMENTOS SVG
========================================= */

function criarSVG(tag, atributos = {}) {

    const elemento = document.createElementNS(

        "http://www.w3.org/2000/svg",

        tag

    );

    Object.entries(atributos).forEach(

        ([chave, valor]) => {

            elemento.setAttribute(chave, valor);

        }

    );

    return elemento;

}

/* =========================================
   CRIAR TABELA ACESSÍVEL
========================================= */

function criarTabela(titulo, cabecalhos, linhas) {

    const tabela = criarElemento(

        "table",
        "tabela-meteorologica"

    );

    const legenda = criarElemento(

        "caption",
        "",
        titulo

    );

    const thead = document.createElement("thead");

    const tbody = document.createElement("tbody");

    const linhaCabecalho = document.createElement("tr");

    cabecalhos.forEach(texto => {

        const th = criarElemento("th", "", texto);

        th.scope = "col";

        linhaCabecalho.appendChild(th);

    });

    thead.appendChild(linhaCabecalho);

    linhas.forEach(linha => {

        const tr = document.createElement("tr");

        linha.forEach((valor, indice) => {

            const celula = criarElemento(

                indice === 0 ? "th" : "td",

                "",

                valor

            );

            if (indice === 0) {

                celula.scope = "row";

            }

            tr.appendChild(celula);

        });

        tbody.appendChild(tr);

    });

    tabela.append(legenda, thead, tbody);

    return tabela;

}

/* =========================================
   GRÁFICO DE TEMPERATURAS
========================================= */

function exibirGraficoTemperaturas(dados) {

    const dias = obterPrevisaoDiaria(dados);

    const container = elementos.graficoTemperaturas;

    container.replaceChildren();

    const valores = dias.flatMap(dia => [

        dia.temperaturaMaxima,

        dia.temperaturaMinima

    ]).filter(Number.isFinite);

    if (valores.length === 0) {

        container.textContent = "Dados indisponíveis.";

        return;

    }

    const largura = 600;

    const altura = 300;

    const margem = {

        esquerda: 48,

        direita: 35,

        superior: 30,

        inferior: 45

    };

    const minimo = Math.floor(

        Math.min(...valores) / 5

    ) * 5 - 5;

    const maximo = Math.ceil(

        Math.max(...valores) / 5

    ) * 5 + 5;

    const larguraUtil =

        largura - margem.esquerda - margem.direita;

    const alturaUtil =

        altura - margem.superior - margem.inferior;

    const x = indice =>

        margem.esquerda +

        indice * larguraUtil /

        Math.max(dias.length - 1, 1);

    const y = valor =>

        margem.superior +

        (maximo - valor) /

        (maximo - minimo) *

        alturaUtil;

    const svg = criarSVG("svg", {

        viewBox: `0 0 ${largura} ${altura}`,

        "aria-hidden": "true",

        focusable: "false"

    });

    /* Linhas horizontais e valores */

    for (

        let valor = minimo;

        valor <= maximo;

        valor += 5

    ) {

        svg.appendChild(

            criarSVG("line", {

                x1: margem.esquerda,

                x2: largura - margem.direita,

                y1: y(valor),

                y2: y(valor),

                class: "grafico-grade"

            })

        );

        const texto = criarSVG("text", {

            x: margem.esquerda - 8,

            y: y(valor) + 4,

            "text-anchor": "end",

            class: "grafico-texto"

        });

        texto.textContent = `${valor}°`;

        svg.appendChild(texto);

    }

    /* Datas no eixo horizontal */

    dias.forEach((dia, indice) => {

        const texto = criarSVG("text", {

            x: x(indice),

            y: altura - 15,

            "text-anchor": "middle",

            class: "grafico-texto"

        });

        texto.textContent = formatarDataCurta(
            dia.data
        );

        svg.appendChild(texto);

    });

    /* Linhas de temperaturas */

    function desenharSerie(propriedade, classe) {

        let caminho = "";

        let segmentoAberto = false;

        dias.forEach((dia, indice) => {

            const valor = dia[propriedade];

            if (!Number.isFinite(valor)) {

                segmentoAberto = false;

                return;

            }

            caminho +=

                `${segmentoAberto ? "L" : "M"} ` +

                `${x(indice)} ${y(valor)} `;

            segmentoAberto = true;

        });

        svg.appendChild(

            criarSVG("path", {

                d: caminho,

                class: `grafico-linha-${classe}`

            })

        );

        dias.forEach((dia, indice) => {

            const valor = dia[propriedade];

            if (!Number.isFinite(valor)) {

                return;

            }

            const ponto = criarSVG("circle", {

                cx: x(indice),

                cy: y(valor),

                r: 5,

                class: `grafico-ponto-${classe}`

            });

            svg.appendChild(ponto);

            const texto = criarSVG("text", {

                x: x(indice),

                y: y(valor) +

                    (classe === "maxima" ? -10 : 17),

                "text-anchor": "middle",

                class: "grafico-texto"

            });

            texto.textContent =

                `${formatarNumero(valor)}°`;

            svg.appendChild(texto);

        });

    }

    desenharSerie(

        "temperaturaMaxima",
        "maxima"

    );

    desenharSerie(

        "temperaturaMinima",
        "minima"

    );

    container.appendChild(svg);

    /* Tabela com os mesmos dados do gráfico */

    const tabela = criarTabela(

        "Temperaturas previstas",

        ["Data", "Máxima", "Mínima"],

        dias.map(dia => [

            formatarDataCurta(dia.data),

            formatarValor(dia.temperaturaMaxima, "°C", 1),

            formatarValor(dia.temperaturaMinima, "°C", 1)

        ])

    );

    container.appendChild(tabela);

}

/* =========================================
   GRÁFICO DE PRECIPITAÇÃO
========================================= */

function exibirGraficoPrecipitacao(dados) {

    const dias = obterPrevisaoDiaria(dados);

    const container = elementos.graficoPrecipitacao;

    container.replaceChildren();

    const valores = dias

        .map(dia => dia.precipitacao)

        .filter(Number.isFinite);

    if (valores.length === 0) {

        container.textContent = "Dados indisponíveis.";

        return;

    }

    const maiorVolume = Math.max(

        ...valores,
        1

    );

    const barras = criarElemento(

        "div",
        "precipitacao-barras"

    );

    barras.setAttribute("aria-hidden", "true");

    dias.forEach(dia => {

        const coluna = criarElemento(

            "div",
            "precipitacao-coluna"

        );

        const valor = criarElemento(

            "span",
            "precipitacao-valor",

            formatarValor(dia.precipitacao, "mm", 1)

        );

        const area = criarElemento(

            "div",
            "precipitacao-area"

        );

        const barra = criarElemento(

            "div",
            "precipitacao-barra"

        );

        const percentual = Number.isFinite(dia.precipitacao)

            ? Math.max(0, dia.precipitacao) / maiorVolume * 100

            : 0;

        barra.style.height = `${percentual}%`;

        area.appendChild(barra);

        const data = criarElemento(

            "span",
            "precipitacao-dia",

            formatarDataCurta(dia.data)

        );

        coluna.append(valor, area, data);

        barras.appendChild(coluna);

    });

    container.appendChild(barras);

    const tabela = criarTabela(

        "Precipitação prevista",

        ["Data", "Volume", "Probabilidade"],

        dias.map(dia => [

            formatarDataCurta(dia.data),

            formatarValor(dia.precipitacao, "mm", 1),

            formatarValor(dia.probabilidadeChuva, "%")

        ])

    );

    container.appendChild(tabela);

}

/* =========================================
   ATUALIZAR URL
========================================= */

function atualizarURL(municipio) {

    const url = new URL(window.location.href);

    url.searchParams.set(

        "municipio",

        String(municipio.id)

    );

    window.history.replaceState(

        null,
        "",
        url

    );

}

/* =========================================
   EXIBIR OU OCULTAR DADOS METEOROLÓGICOS
========================================= */

function mostrarDadosMeteorologicos(mostrar) {

    const secoes = elementos.painel.querySelectorAll(

        ".condicoes-atuais, " +

        ".painel-solar, " +

        ".previsao-horaria, " +

        ".previsao-semanal, " +

        ".grafico-temperaturas, " +

        ".grafico-precipitacao"

    );

    secoes.forEach(secao => {

        secao.hidden = !mostrar;

    });

}

/* =========================================
   CARREGAR PREVISÃO COMPLETA
========================================= */

async function carregarPrevisao(

    municipio,

    forcarAtualizacao = false,

    rolarPagina = true

) {

    if (!municipio) {

        return;

    }

    const identificadorConsulta = ++consultaAtual;

    municipioAtual = municipio;

    elementos.painel.hidden = false;

    elementos.painel.setAttribute(

        "aria-busy",
        "true"

    );

    elementos.atualizarPrevisao.disabled = true;

    elementos.botaoFavorito.disabled = true;

    mostrarDadosMeteorologicos(false);

    exibirIdentificacao(municipio);

    atualizarBotaoFavorito();

    atualizarURL(municipio);

    exibirMensagem(

        elementos.mensagemPrevisao,

        `Consultando informações meteorológicas de ${municipio.nome}...`,

        "carregamento"

    );

    try {

        const dados = await consultarClima(

            municipio.latitude,

            municipio.longitude,

            forcarAtualizacao

        );

        /* Ignora respostas de consultas anteriores */

        if (identificadorConsulta !== consultaAtual) {

            return;

        }

        exibirCondicoesAtuais(dados);

        exibirInformacoesSolares(dados);

        exibirPrevisaoHoraria(dados);

        exibirPrevisaoSemanal(dados);

        exibirGraficoTemperaturas(dados);

        exibirGraficoPrecipitacao(dados);

        mostrarDadosMeteorologicos(true);

        exibirMensagem(

            elementos.mensagemPrevisao,
            ""

        );

        console.log(

            `Previsão carregada: ${municipio.nome}`

        );

        if (rolarPagina) {

            const movimentoReduzido = window.matchMedia(

                "(prefers-reduced-motion: reduce)"

            ).matches;

            elementos.painel.scrollIntoView({

                behavior: movimentoReduzido

                    ? "auto"

                    : "smooth",

                block: "start"

            });

        }

    } catch (erro) {

        if (identificadorConsulta !== consultaAtual) {

            return;

        }

        console.error(

            "Erro ao consultar previsão:",

            erro

        );

        mostrarDadosMeteorologicos(false);

        exibirMensagem(

            elementos.mensagemPrevisao,

            `Não foi possível carregar a previsão de ${municipio.nome}. ` +

            "Verifique sua conexão e tente novamente.",

            "erro"

        );

    } finally {

        if (identificadorConsulta === consultaAtual) {

            elementos.painel.setAttribute(

                "aria-busy",
                "false"

            );

            elementos.atualizarPrevisao.disabled = false;

            elementos.botaoFavorito.disabled = false;

        }

    }

}

/* =========================================
   EVENTOS DO FORMULÁRIO
========================================= */

function configurarEventos() {

    elementos.pesquisa.addEventListener(

        "input",

        pesquisarMunicipios

    );

    elementos.limparPesquisa.addEventListener(

        "click",

        limparPesquisa

    );

    elementos.formulario.addEventListener(

        "submit",

        evento => {

            evento.preventDefault();

            const municipio = localizarMunicipio(

                elementos.selecao.value

            );

            if (!municipio) {

                exibirMensagem(

                    elementos.mensagemPesquisa,

                    "Selecione um município válido.",

                    "erro"

                );

                return;

            }

            selecionarMunicipio(municipio);

        }

    );

    elementos.botaoFavorito.addEventListener(

        "click",

        gerenciarFavorito

    );

    elementos.atualizarPrevisao.addEventListener(

        "click",

        () => {

            if (municipioAtual) {

                carregarPrevisao(

                    municipioAtual,

                    true,

                    false

                );

            }

        }

    );

    /* Sincroniza favoritos entre abas */

    window.addEventListener("storage", evento => {

        if (

            evento.key === "tempo_sp_favoritos" ||

            evento.key === null

        ) {

            exibirFavoritos();

            atualizarBotaoFavorito();

        }

    });

}

/* =========================================
   MUNICÍPIO RECEBIDO PELA URL
========================================= */

function obterMunicipioInicial() {

    const parametros = new URLSearchParams(

        window.location.search

    );

    const id = parametros.get("municipio");

    if (id) {

        const municipio = localizarMunicipio(id);

        if (municipio) {

            return municipio;

        }

        exibirMensagem(

            elementos.mensagemPesquisa,

            "O município informado na URL não foi encontrado.",

            "erro"

        );

    }

    return municipios.find(municipio => {

        return municipio.capital === true;

    }) || municipios.find(municipio => {

        return municipio.nome === MUNICIPIO_PADRAO;

    }) || municipios[0];

}

/* =========================================
   INICIALIZAÇÃO DA PÁGINA
========================================= */

async function inicializar() {

    console.log(

        "Inicializando página de previsão do Tempo SP..."

    );

    elementos.pesquisa.disabled = true;

    elementos.selecao.disabled = true;

    const botaoConsultar =

        elementos.formulario.querySelector(

            'button[type="submit"]'

        );

    botaoConsultar.disabled = true;

    try {

        municipios = await carregarMunicipios();

        if (municipios.length === 0) {

            throw new Error(

                "Nenhum município disponível."

            );

        }

        elementos.totalMunicipios.textContent =

            municipios.length;

        preencherMunicipios(municipios);

        configurarEventos();

        exibirFavoritos();

        elementos.pesquisa.disabled = false;

        elementos.selecao.disabled = false;

        botaoConsultar.disabled = false;

        console.log(

            `Total de municípios disponíveis: ${municipios.length}`

        );

        const municipioInicial = obterMunicipioInicial();

        if (municipioInicial) {

            elementos.pesquisa.value =

                municipioInicial.nome;

            elementos.selecao.value =

                String(municipioInicial.id);

            await carregarPrevisao(

                municipioInicial,

                false,

                false

            );

        }

        console.log(

            "Página de previsão inicializada."

        );

    } catch (erro) {

        console.error(

            "Erro na inicialização:",

            erro

        );

        exibirMensagem(

            elementos.mensagemPesquisa,

            "Não foi possível carregar os municípios. Atualize a página e tente novamente.",

            "erro"

        );

    }

}

/* =========================================
   EXECUTAR INICIALIZAÇÃO
========================================= */

inicializar();
