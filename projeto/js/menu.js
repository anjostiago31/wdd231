
// Elementos do menu
const botaoMenu = document.querySelector("#botao-menu");
const navegacao = document.querySelector("#navegacao");

if (botaoMenu && navegacao) {

    function controlarMenu(aberto) {

        botaoMenu.classList.toggle("ativo", aberto);
        navegacao.classList.toggle("ativo", aberto);

        botaoMenu.setAttribute("aria-expanded", String(aberto));

        botaoMenu.setAttribute(
            "aria-label",
            aberto
                ? "Fechar menu de navegação"
                : "Abrir menu de navegação"
        );
    }

    // Abrir e fechar o menu
    botaoMenu.addEventListener("click", () => {

        const aberto =
            botaoMenu.getAttribute("aria-expanded") === "true";

        controlarMenu(!aberto);
    });

    // Fechar ao selecionar um link
    navegacao.querySelectorAll("a").forEach(link => {

        link.addEventListener("click", () => {
            controlarMenu(false);
        });
    });

    // Fechar utilizando a tecla Escape
    document.addEventListener("keydown", evento => {

        if (
            evento.key === "Escape" &&
            botaoMenu.getAttribute("aria-expanded") === "true"
        ) {
            controlarMenu(false);
            botaoMenu.focus();
        }
    });

    // Fechar ao clicar fora do menu
    document.addEventListener("click", evento => {

        if (
            !navegacao.contains(evento.target) &&
            !botaoMenu.contains(evento.target)
        ) {
            controlarMenu(false);
        }
    });

    // Restaurar o menu ao mudar para desktop
    const telaMaior = window.matchMedia("(min-width: 900px)");

    telaMaior.addEventListener("change", evento => {

        if (evento.matches) {
            controlarMenu(false);
        }
    });
}
