"""Confere e limpa tudo que é enviado pelo painel."""
import json
import struct
import uuid
from io import BytesIO

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from PIL import Image, ImageOps

MB = 1024 * 1024
FOTO_MAX = 10 * MB
FOTO_MAX_PIXELS = 50_000_000
MODELO_MAX = 25 * MB


def caminho_foto(instance, filename):
    # Nome sorteado: ninguém controla o nome do arquivo no servidor.
    return f"fotos/{uuid.uuid4().hex}.webp"


def caminho_modelo(instance, filename):
    return f"modelos/{uuid.uuid4().hex}.glb"


def validar_foto(arquivo):
    if arquivo.size > FOTO_MAX:
        raise ValidationError("A foto pode ter no máximo 10 MB.")
    try:
        arquivo.seek(0)
        with Image.open(arquivo, formats=["JPEG", "PNG", "WEBP"]) as imagem:
            largura, altura = imagem.size
    except Exception:
        raise ValidationError("Envie uma foto JPG, PNG ou WEBP válida.")
    finally:
        arquivo.seek(0)
    if largura * altura > FOTO_MAX_PIXELS:
        raise ValidationError("A foto tem pixels demais. Reduza o tamanho dela.")


def refazer_foto(arquivo):
    """Redesenha a foto do zero em WEBP.

    Isso apaga código escondido e dados pessoais (como o GPS do celular),
    e ainda deixa o site mais rápido.
    """
    arquivo.seek(0)
    with Image.open(arquivo, formats=["JPEG", "PNG", "WEBP"]) as original:
        imagem = ImageOps.exif_transpose(original).convert("RGBA")
    imagem.thumbnail((2000, 2000))
    limpa = Image.new("RGBA", imagem.size)
    limpa.paste(imagem)
    saida = BytesIO()
    limpa.save(saida, "WEBP", quality=88)
    return ContentFile(saida.getvalue(), name="foto.webp")


def validar_modelo_3d(arquivo):
    """Confere se é mesmo um .glb e se ele não busca nada na internet."""
    if arquivo.size > MODELO_MAX:
        raise ValidationError("O modelo 3D pode ter no máximo 25 MB.")
    erro = ValidationError("Envie um modelo 3D no formato .glb (glTF 2.0).")
    try:
        arquivo.seek(0)
        magico, versao, tamanho = struct.unpack("<4sII", arquivo.read(12))
        tam_json, tipo = struct.unpack("<I4s", arquivo.read(8))
        if (magico, versao, tamanho, tipo) != (b"glTF", 2, arquivo.size, b"JSON"):
            raise erro
        if tam_json > 5 * MB:
            raise erro
        dados = json.loads(arquivo.read(tam_json))
        itens = dados.get("buffers", []) + dados.get("images", [])
        uris = [item["uri"] for item in itens if "uri" in item]
        externo = any(not str(uri).startswith("data:") for uri in uris)
    except (struct.error, ValueError, TypeError, AttributeError, RecursionError):
        raise erro
    finally:
        arquivo.seek(0)
    if externo:
        raise ValidationError(
            "Este modelo usa arquivos de fora. Exporte de novo com as texturas embutidas."
        )
