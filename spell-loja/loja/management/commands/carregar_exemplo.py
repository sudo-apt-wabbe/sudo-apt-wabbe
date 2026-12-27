"""Coloca as 5 camisetas do Instagram no site: python manage.py carregar_exemplo

Para trocar as 5 pela versão mais nova: python manage.py carregar_exemplo --refazer

As fotos vêm dos posts, e as estampas dos modelos 3D foram tiradas delas.
"""
from decimal import Decimal
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from loja.models import Camiseta, Configuracao, Foto

EXEMPLOS = Path(__file__).resolve().parents[2] / "exemplo"

# Valores ilustrativos, só para ver o site com preço.
PRECO = Decimal("119.99")
PRECO_ANTIGO = Decimal("149.99")

VISTAS = ["costas e frente", "costas", "frente", "estampa das costas de perto"]
MANGAS = "Código de barras com SAI DESSA em volta das duas mangas"

CAMISETAS = [
    {
        "nome": "Spider-Man", "slug": "spider-man", "cor": "#f01832", "letra": "quadrinho",
        "estampa_frente": "Aranha vermelha com etiqueta SPELL no peito",
        "estampa_costas": "Letreiro amarelo em teia com o Homem-Aranha saltando",
        "cor_tecido": "Preto",
    },
    {
        "nome": "Hello Kitty", "slug": "hello-kitty", "cor": "#ff5cc0", "letra": "gotica",
        "estampa_frente": "Hello Kitty com asas no peito",
        "estampa_costas": "Letreiro metal rosa com a Hello Kitty bailarina",
        "cor_tecido": "Preto",
    },
    {
        "nome": "Rock Lee", "slug": "rock-lee", "cor": "#2fc98a", "letra": "veloz",
        "estampa_frente": "Rosto do Rock Lee com letreiro SPELL",
        "estampa_costas": "Letreiro metal, Rock Lee em ação e quadros de mangá",
        "cor_tecido": "Verde",
    },
    {
        "nome": "Berserk", "slug": "berserk", "cor": "#6a2bff", "letra": "metal",
        "estampa_frente": "Marca do sacrifício com SPELL em japonês",
        "estampa_costas": "Letreiro com o Guts em preto e branco e quadro de mangá",
        "cor_tecido": "Preto",
    },
    {
        "nome": "Arcanine", "slug": "arcanine", "cor": "#ff5a14", "letra": "pixel",
        "estampa_frente": "Arcanine em pixel art com letreiro SPELL",
        "estampa_costas": "Arcanine em chamas com o nome repetido ao fundo",
        "cor_tecido": "Preto",
    },
]


class Command(BaseCommand):
    help = "Carrega as camisetas de exemplo em um site vazio."

    def add_arguments(self, parser):
        parser.add_argument(
            "--refazer", action="store_true",
            help="Apaga só as 5 camisetas de exemplo (e o que você mudou nelas) e carrega de novo.",
        )

    def handle(self, *args, **options):
        exemplos = Camiseta.objects.filter(slug__in=[dados["slug"] for dados in CAMISETAS])
        if not options["refazer"] and Camiseta.objects.exists():
            raise CommandError("O site já tem camisetas. Não mexi em nada. Para trocar os exemplos, use --refazer.")

        with transaction.atomic():
            exemplos.delete()
            Configuracao.atual().save()
            for ordem, dados in enumerate(CAMISETAS):
                camiseta = Camiseta(ordem=ordem, publicada=True, estampa_mangas=MANGAS,
                                    preco=PRECO, preco_antigo=PRECO_ANTIGO, **dados)
                with open(EXEMPLOS / f"{camiseta.slug}.glb", "rb") as modelo:
                    camiseta.modelo_3d = File(modelo)
                    camiseta.full_clean()
                    camiseta.save()
                for posicao, vista in enumerate(VISTAS):
                    arquivo = EXEMPLOS / f"{camiseta.slug}-{posicao + 1}.jpg"
                    if not arquivo.exists():
                        continue
                    with open(arquivo, "rb") as imagem:
                        legenda = f"Camiseta {camiseta.nome}, {vista}"
                        Foto(
                            camiseta=camiseta, imagem=File(imagem), legenda=legenda, ordem=posicao
                        ).save()
                for posicao, nome in enumerate(["P", "M", "G", "GG"]):
                    camiseta.tamanhos.create(nome=nome, ordem=posicao)
        self.stdout.write(self.style.SUCCESS("5 camisetas de exemplo carregadas."))
