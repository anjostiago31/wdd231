
import json
import unicodedata
from pathlib import Path
from urllib.request import urlopen

# Fonte dos dados geográficos
URL = (
    "https://raw.githubusercontent.com/"
    "kelvins/municipios-brasileiros/main/json/municipios.json"
)

# Municípios em destaque na página inicial
DESTAQUES = {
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
}


def normalizar(texto):

    return unicodedata.normalize(
        "NFKD", texto
    ).encode("ascii", "ignore").decode().lower()


try:

    print("Baixando a base de municípios brasileiros...")

    with urlopen(URL, timeout=30) as resposta:

        dados = json.loads(
            resposta.read().decode("utf-8-sig")
        )

    municipios = []

    for cidade in dados:

        # Código 35 corresponde ao estado de São Paulo
        if int(cidade["codigo_uf"]) != 35:
            continue

        municipio = {

            "id": int(cidade["codigo_ibge"]),

            "nome": cidade["nome"],

            "estado": "São Paulo",

            "uf": "SP",

            "regiao": "Estado de São Paulo",

            "latitude": float(cidade["latitude"]),

            "longitude": float(cidade["longitude"]),

            "capital": bool(int(cidade["capital"])),

            "destaque": cidade["nome"] in DESTAQUES

        }

        municipios.append(municipio)

    # Ordenar alfabeticamente
    municipios.sort(
        key=lambda cidade: normalizar(cidade["nome"])
    )

    # Validar quantidade e identificadores
    if len(municipios) != 645:
        raise ValueError(
            f"Esperados 645 municípios, "
            f"encontrados {len(municipios)}."
        )

    if len({cidade["id"] for cidade in municipios}) != 645:
        raise ValueError("Foram encontrados códigos duplicados.")

    # Criar pasta de dados
    pasta = Path(__file__).resolve().parent / "dados"

    pasta.mkdir(parents=True, exist_ok=True)

    arquivo = pasta / "municipios.json"

    # Salvar arquivo JSON
    with arquivo.open("w", encoding="utf-8") as saida:

        json.dump(
            municipios,
            saida,
            ensure_ascii=False,
            indent=4
        )

    print("-" * 50)
    print("Arquivo gerado com sucesso!")
    print(f"Total de municípios: {len(municipios)}")
    print(f"Arquivo: {arquivo}")
    print("-" * 50)

except Exception as erro:

    print(f"Erro ao gerar municípios: {erro}")
