
/* =========================================
   TEMPO SP - MUNICÍPIOS FAVORITOS
========================================= */

/* =========================================
   CONFIGURAÇÕES
========================================= */

const CHAVE_FAVORITOS = "tempo_sp_favoritos";

const LIMITE_FAVORITOS = 645;

let favoritosMemoria = [];

/* =========================================
   OBTER FAVORITOS
========================================= */

export function obterFavoritos() {

    try {

        const dados = localStorage.getItem(
            CHAVE_FAVORITOS
        );

        if (!dados) {

            favoritosMemoria = [];

            return [];

        }

        const favoritos = JSON.parse(dados);

        if (!Array.isArray(favoritos)) {

            return [];

        }

        favoritosMemoria = [...new Set(

            favoritos
                .map(id => String(id))
                .filter(id => /^\d{7}$/.test(id))

        )].slice(0, LIMITE_FAVORITOS);

        return [...favoritosMemoria];

    } catch (erro) {

        console.warn(
            "Não foi possível acessar os favoritos.",
            erro
        );

        return [...favoritosMemoria];

    }

}

/* =========================================
   SALVAR FAVORITOS
========================================= */

function salvarFavoritos(favoritos) {

    favoritosMemoria = [...favoritos];

    try {

        localStorage.setItem(

            CHAVE_FAVORITOS,

            JSON.stringify(favoritos)

        );

        return true;

    } catch (erro) {

        console.warn(
            "Não foi possível salvar os favoritos.",
            erro
        );

        return false;

    }

}

/* =========================================
   VERIFICAR SE É FAVORITO
========================================= */

export function ehFavorito(id) {

    return obterFavoritos().includes(
        String(id)
    );

}

/* =========================================
   ADICIONAR MUNICÍPIO
========================================= */

export function adicionarFavorito(id) {

    const codigo = String(id);

    if (!/^\d{7}$/.test(codigo)) {

        return false;

    }

    const favoritos = obterFavoritos();

    if (favoritos.includes(codigo)) {

        return true;

    }

    if (favoritos.length >= LIMITE_FAVORITOS) {

        return false;

    }

    favoritos.push(codigo);

    return salvarFavoritos(favoritos);

}

/* =========================================
   REMOVER MUNICÍPIO
========================================= */

export function removerFavorito(id) {

    const codigo = String(id);

    const favoritos = obterFavoritos().filter(

        favorito => favorito !== codigo

    );

    return salvarFavoritos(favoritos);

}

/* =========================================
   ALTERNAR FAVORITO
========================================= */

export function alternarFavorito(id) {

    const adicionado = !ehFavorito(id);

    const salvo = adicionado

        ? adicionarFavorito(id)

        : removerFavorito(id);

    return {

        adicionado,
        salvo

    };

}

/* =========================================
   CONTAR FAVORITOS
========================================= */

export function contarFavoritos() {

    return obterFavoritos().length;

}

/* =========================================
   LIMPAR FAVORITOS
========================================= */

export function limparFavoritos() {

    return salvarFavoritos([]);

}

/* =========================================
   OBTER DADOS DOS MUNICÍPIOS FAVORITOS
========================================= */

export function obterMunicipiosFavoritos(municipios) {

    if (!Array.isArray(municipios)) {

        return [];

    }

    const favoritos = new Set(
        obterFavoritos()
    );

    return municipios

        .filter(municipio => {

            return favoritos.has(
                String(municipio.id)
            );

        })

        .sort((a, b) => {

            return a.nome.localeCompare(
                b.nome,
                "pt-BR"
            );

        });

}
