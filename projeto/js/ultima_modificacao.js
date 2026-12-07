
// Ano atual
const anoAtual = document.querySelector("#ano-atual");

if (anoAtual) {
    anoAtual.textContent = new Date().getFullYear();
}

// Última modificação do documento
const ultimaModificacao =
    document.querySelector("#ultima-modificacao");

if (ultimaModificacao) {

    const data = new Date(document.lastModified);

    ultimaModificacao.textContent =
        data.toLocaleString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        });
}
