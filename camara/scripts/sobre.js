/* Câmara de Comércio de Garça | sobre.js */
/* WDD231 - S05 */

/* ========================================
   IMPORTAÇÃO DOS DADOS
======================================== */

import { pontosInteresse } from "../data/pontos-interesse.mjs";

/* ========================================
   ELEMENTOS DA PÁGINA
======================================== */

const galeria = document.querySelector("#pontos-interesse");
const mensagemVisita = document.querySelector("#mensagem-visita");

const modal = document.querySelector("#modal-ponto");
const modalTitulo = document.querySelector("#modal-titulo");
const modalDescricao = document.querySelector("#modal-descricao");
const modalEndereco = document.querySelector("#modal-endereco");

/* ========================================
   GERAÇÃO DOS CARTÕES
======================================== */

function gerarCartoes() {

    galeria.replaceChildren();

    pontosInteresse.forEach((ponto) => {

        // Criação do cartão
        const cartao = document.createElement("article");

        cartao.classList.add("ponto-card");

        // Título
        const titulo = document.createElement("h2");

        titulo.textContent = ponto.nome;

        // Figura
        const figura = document.createElement("figure");

        // Imagem
        const imagem = document.createElement("img");

        imagem.src = ponto.imagem;
        imagem.alt = ponto.alt;
        imagem.width = 300;
        imagem.height = 200;
        imagem.loading = "lazy";
        imagem.decoding = "async";

        figura.appendChild(imagem);

        // Endereço
        const endereco = document.createElement("address");

        endereco.textContent = ponto.endereco;

        // Descrição
        const descricao = document.createElement("p");

        descricao.textContent = ponto.descricao;

        // Botão Saiba mais
        const botao = document.createElement("button");

        botao.type = "button";
        botao.textContent = "Saiba mais";

        botao.setAttribute(
            "aria-label",
            `Saiba mais sobre ${ponto.nome}`
        );

        botao.addEventListener("click", () => {
            abrirModal(ponto);
        });

        // Adiciona os elementos ao cartão
        cartao.append(
            titulo,
            figura,
            endereco,
            descricao,
            botao
        );

        // Adiciona o cartão à galeria
        galeria.appendChild(cartao);

    });

}

/* ========================================
   MODAL - SAIBA MAIS
======================================== */

function abrirModal(ponto) {

    modalTitulo.textContent = ponto.nome;
    modalDescricao.textContent = ponto.descricao;
    modalEndereco.textContent = ponto.endereco;

    modal.showModal();

}

/* FECHAR MODAL AO CLICAR FORA */

modal.addEventListener("click", (evento) => {

    if (evento.target !== modal) {
        return;
    }

    const limites = modal.getBoundingClientRect();

    const clicouFora =
        evento.clientX < limites.left ||
        evento.clientX > limites.right ||
        evento.clientY < limites.top ||
        evento.clientY > limites.bottom;

    if (clicouFora) {
        modal.close();
    }

});

/* ========================================
   CONTROLE DA ÚLTIMA VISITA
======================================== */

function verificarUltimaVisita() {

    const chave = "ultimaVisitaSobreGarca";

    const agora = Date.now();

    const milissegundosPorDia =
        1000 * 60 * 60 * 24;

    const boasVindas =
        "Boas-vindas! Entre em contato conosco caso tenha alguma dúvida.";

    try {

        // Recupera a data da última visita
        const ultimaVisita = localStorage.getItem(chave);

        // Primeiro acesso ou data inválida
        if (
            ultimaVisita === null ||
            !Number.isFinite(Number(ultimaVisita)) ||
            Number(ultimaVisita) <= 0 ||
            Number(ultimaVisita) > agora
        ) {

            mensagemVisita.textContent = boasVindas;

        } else {

            // Calcula o intervalo entre as visitas
            const diferenca =
                agora - Number(ultimaVisita);

            // Converte milissegundos em dias inteiros
            const dias = Math.floor(
                diferenca / milissegundosPorDia
            );

            // Retorno em menos de 24 horas
            if (dias < 1) {

                mensagemVisita.textContent =
                    "Já voltou? Que legal!";

            } else {

                // Controle de singular e plural
                const unidade =
                    dias === 1 ? "dia" : "dias";

                mensagemVisita.textContent =
                    `Seu último acesso foi há ${dias} ${unidade}.`;

            }

        }

        // Armazena a data do acesso atual
        localStorage.setItem(chave, String(agora));

    } catch (erro) {

        // Mantém a página funcional caso o
        // armazenamento local esteja indisponível
        mensagemVisita.textContent = boasVindas;

    }

}

/* ========================================
   INICIALIZAÇÃO DA PÁGINA
======================================== */

gerarCartoes();

verificarUltimaVisita();