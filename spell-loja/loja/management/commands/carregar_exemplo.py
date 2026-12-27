"""Coloca as 5 camisetas do Instagram no site: python manage.py carregar_exemplo

As fotos são recortes dos posts e os modelos 3D são genéricos. Troque pelo painel.
"""
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from loja.models import Camiseta, Configuracao, Foto

EXEMPLOS = Path(__file__).resolve().parents[2] / "exemplo"

CAMISETAS = [
    {
        "nome": "Spider-Man", "slug": "spider-man", "cor": "#f01832", "letra": "quadrinho",
        "estampa_frente": "Aranha vermelha pequena no peito",
        "estampa_costas": "Letreiro amarelo com o herói em salto",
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
        "estampa_frente": "Rock Lee com letreiro SPELL no peito",
        "estampa_costas": "Letreiro metal com quadros de mangá",
        "cor_tecido": "Verde",
    },
    {
        "nome": "Berserk", "slug": "berserk", "cor": "#6a2bff", "letra": "metal",
        "estampa_frente": "Símbolo da marca do sacrifício no peito",
        "estampa_costas": "Letreiro com ilustração em preto e branco",
        "cor_tecido": "Preto",
    },
    {
        "nome": "Arcanine", "slug": "arcanine", "cor": "#ff5a14", "letra": "pixel",
        "estampa_frente": "Arcanine pequeno no peito",
        "estampa_costas": "Ilustração em tons de fogo com letreiro",
        "cor_tecido": "Preto",
    },
]


class Command(BaseCommand):
    help = "Carrega as camisetas de exemplo em um site vazio."

    def handle(self, *args, **options):
        if Camiseta.objects.exists():
            raise CommandError("O site já tem camisetas. Não mexi em nada.")

        with transaction.atomic():
            Configuracao.atual().save()
            for ordem, dados in enumerate(CAMISETAS):
                camiseta = Camiseta(ordem=ordem, publicada=True, **dados)
                with open(EXEMPLOS / f"{camiseta.slug}.glb", "rb") as modelo:
                    camiseta.modelo_3d = File(modelo)
                    camiseta.full_clean()
                    camiseta.save()
                with open(EXEMPLOS / f"{camiseta.slug}.jpg", "rb") as imagem:
                    legenda = f"Camiseta {camiseta.nome}, costas e frente"
                    Foto(camiseta=camiseta, imagem=File(imagem), legenda=legenda).save()
                for posicao, nome in enumerate(["P", "M", "G", "GG"]):
                    camiseta.tamanhos.create(nome=nome, ordem=posicao)
        self.stdout.write(self.style.SUCCESS("5 camisetas de exemplo carregadas."))
