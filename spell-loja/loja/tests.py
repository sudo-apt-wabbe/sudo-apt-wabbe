import json
import struct
import tempfile
from io import BytesIO
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import RequestFactory, TestCase, override_settings
from django.urls import reverse
from django_otp.oath import TOTP
from PIL import Image

from .arquivos import validar_foto, validar_modelo_3d
from .models import Camiseta, Foto
from .seguranca import ip_do_visitante

SENHA = "uma-senha-bem-longa-42"


def glb(dados):
    corpo = json.dumps(dados).encode()
    corpo += b" " * (-len(corpo) % 4)
    cabecalho = struct.pack("<4sII", b"glTF", 2, 20 + len(corpo))
    return cabecalho + struct.pack("<I4s", len(corpo), b"JSON") + corpo


def foto_jpg(exif=None):
    saida = BytesIO()
    Image.new("RGB", (60, 40), "red").save(saida, "JPEG", **({"exif": exif} if exif else {}))
    return saida.getvalue()


@override_settings(MEDIA_ROOT=tempfile.mkdtemp())
class LojaTest(TestCase):
    def setUp(self):
        self.peca = Camiseta.objects.create(nome="Teste", slug="teste", publicada=True)
        self.peca.tamanhos.create(nome="M")

    def test_paginas_abrem(self):
        self.assertContains(self.client.get("/"), "Teste")
        self.assertContains(self.client.get("/camiseta/teste/"), "Preço sob consulta")

    def test_historia_so_conta_o_que_foi_preenchido(self):
        self.assertEqual(self.peca.historia, [])
        self.peca.estampa_costas = "Dragão"
        self.peca.modelagem = "Oversized."
        self.assertEqual(self.peca.historia, [
            ("costas", "Nas costas"),
            ("caimento", "No corpo"),
        ])
        # Sem modelo 3D a página abre direto nos dados da peça.
        self.assertNotContains(self.client.get("/camiseta/teste/"), "data-historia")
        self.peca.modelo_3d.name = "modelos/teste.glb"
        self.peca.save()
        self.assertContains(self.client.get("/camiseta/teste/"), 'data-parada="costas"')

    def test_promocao(self):
        self.peca.preco, self.peca.preco_antigo = 119.99, 149.99
        self.peca.save()
        self.assertContains(self.client.get("/camiseta/teste/"), "149,99</s>")
        self.peca.preco_antigo = 100
        with self.assertRaises(ValidationError):
            self.peca.clean()

    def test_refazer_exemplos_nao_apaga_as_outras(self):
        call_command("carregar_exemplo", refazer=True, verbosity=0)
        call_command("carregar_exemplo", refazer=True, verbosity=0)
        self.assertEqual(Camiseta.objects.count(), 6)

    def test_loja_vazia_abre(self):
        Camiseta.objects.all().delete()
        self.assertEqual(self.client.get("/").status_code, 200)

    def test_rascunho_fica_escondido(self):
        Camiseta.objects.create(nome="Segredo", slug="segredo")
        self.assertNotContains(self.client.get("/"), "Segredo")
        self.assertEqual(self.client.get("/camiseta/segredo/").status_code, 404)

    def test_texto_do_painel_nao_vira_codigo(self):
        self.peca.descricao = "<script>alert(1)</script>"
        self.peca.nome = "</script><script>alert(2)</script>"
        self.peca.save()
        for endereco in ("/", "/camiseta/teste/"):
            self.assertNotContains(self.client.get(endereco), "<script>alert")

    def test_tinta_mais_legivel(self):
        self.assertEqual(Camiseta(cor="#ffffff").tinta, "#0b0b0c")
        self.assertEqual(Camiseta(cor="#000000").tinta, "#ffffff")

    def test_cabecalhos(self):
        resposta = self.client.get("/")
        csp = resposta["Content-Security-Policy"]
        self.assertIn("script-src 'self' 'wasm-unsafe-eval';", csp)
        self.assertEqual(resposta["X-Frame-Options"], "DENY")
        self.assertEqual(resposta["X-Content-Type-Options"], "nosniff")

    def test_foto_e_limpa_renomeada_e_apagada(self):
        exif = Image.Exif()
        exif[0x010E] = "dado pessoal"
        arquivo = SimpleUploadedFile("../../invasor.php.jpg", foto_jpg(exif))
        with self.captureOnCommitCallbacks(execute=True):
            foto = Foto.objects.create(camiseta=self.peca, imagem=arquivo, legenda="x")
        self.assertRegex(foto.imagem.name, r"^fotos/[0-9a-f]{32}\.webp$")
        with foto.imagem.open() as salvo:
            self.assertNotIn(b"dado pessoal", salvo.read())
        deposito, nome = foto.imagem.storage, foto.imagem.name
        with self.captureOnCommitCallbacks(execute=True):
            foto.delete()
        self.assertFalse(deposito.exists(nome))


class ArquivosTest(TestCase):
    def test_foto_falsa_e_recusada(self):
        for conteudo in (b"<?php evil ?>", b"<svg onload=alert(1)>", b""):
            with self.assertRaises(ValidationError):
                validar_foto(SimpleUploadedFile("foto.jpg", conteudo))

    def test_modelo_3d(self):
        validar_modelo_3d(SimpleUploadedFile("a.glb", glb({"asset": {"version": "2.0"}})))
        ruins = [
            b"",
            b"MZ programa disfarcado de modelo",
            glb({"images": [{"uri": "https://site-ruim.com/x.png"}]}),
            glb([1, 2]),
            glb({"images": "texto"}),
            glb({"images": None}),
            glb({}) + b"lixo escondido",
        ]
        for conteudo in ruins:
            with self.subTest(conteudo[:40]), self.assertRaises(ValidationError):
                validar_modelo_3d(SimpleUploadedFile("a.glb", conteudo))


class PainelTest(TestCase):
    def setUp(self):
        comandos = "loja.management.commands.criar_admin"
        with patch("builtins.input", return_value="dono"), patch(
            f"{comandos}.getpass", return_value=SENHA
        ):
            call_command("criar_admin", stdout=open("/dev/null", "w"))
        self.usuario = get_user_model().objects.get(username="dono")
        self.login = reverse("admin:login")

    def codigo(self):
        celular = self.usuario.totpdevice_set.get()
        return f"{TOTP(celular.bin_key).token():06d}"

    def entrar(self, senha=SENHA, codigo=""):
        return self.client.post(
            self.login, {"username": "dono", "password": senha, "otp_token": codigo}
        )

    def dentro(self):
        return self.client.get(reverse("admin:index")).status_code == 200

    def test_endereco_padrao_nao_existe(self):
        self.assertEqual(self.client.get("/admin/").status_code, 404)

    def test_so_a_senha_nao_basta(self):
        self.entrar()
        self.assertFalse(self.dentro())
        self.entrar(codigo="abc")
        self.assertFalse(self.dentro())
        # Nem com a sessão de um usuário logado sem o código do celular.
        self.client.force_login(self.usuario)
        self.assertFalse(self.dentro())

    def test_senha_e_codigo_entram(self):
        self.entrar(codigo=self.codigo())
        self.assertTrue(self.dentro())
        for modelo in ("camiseta", "configuracao"):
            self.assertEqual(self.client.get(reverse(f"admin:loja_{modelo}_add")).status_code, 200)

    def test_codigo_reserva_funciona_uma_vez_so(self):
        codigo = self.usuario.staticdevice_set.get().token_set.first().token
        self.entrar(codigo=codigo)
        self.assertTrue(self.dentro())
        self.client.logout()
        self.entrar(codigo=codigo)
        self.assertFalse(self.dentro())

    def test_varios_codigos_errados_travam_o_celular(self):
        for _ in range(3):
            self.entrar(codigo="000000")
        self.entrar(codigo=self.codigo())
        self.assertFalse(self.dentro())

    def test_bloqueia_depois_de_errar_muito(self):
        for _ in range(settings.AXES_FAILURE_LIMIT):
            resposta = self.entrar(senha="errada")
        self.assertEqual(resposta.status_code, 429)
        self.entrar(codigo=self.codigo())  # nem com a senha certa
        self.assertFalse(self.dentro())

    @override_settings(QTD_PROXIES=1)
    def test_ip_falsificado_e_ignorado(self):
        pedido = RequestFactory().get("/", HTTP_X_FORWARDED_FOR="1.1.1.1, 9.9.9.9")
        self.assertEqual(ip_do_visitante(pedido), "9.9.9.9")
