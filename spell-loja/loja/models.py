from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator, MinValueValidator, RegexValidator
from django.db import models
from django.urls import reverse

from .arquivos import (
    caminho_foto,
    caminho_modelo,
    refazer_foto,
    validar_foto,
    validar_modelo_3d,
)

PRETO, BRANCO = "#0b0b0c", "#ffffff"


def _luminancia(cor):
    """Quão clara é uma cor, de 0 (preto) a 1 (branco). Fórmula da WCAG."""
    canais = [int(cor[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in canais]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


class Configuracao(models.Model):
    """Informações gerais da loja. Existe uma só."""

    whatsapp = models.CharField(
        "WhatsApp",
        max_length=15,
        blank=True,
        validators=[RegexValidator(r"^\d{10,15}$", "Use só números. Ex.: 5521999998888")],
        help_text="Com 55 e DDD, só números. Vazio: os pedidos vão pelo Instagram.",
    )
    instagram = models.CharField(
        max_length=30,
        default="spellunite",
        validators=[RegexValidator(r"^[A-Za-z0-9._]+$", "Só o nome de usuário, sem @.")],
        help_text="Só o nome de usuário, sem @.",
    )
    aviso = models.CharField(
        "aviso no topo",
        max_length=120,
        blank=True,
        help_text="Ex.: Frete grátis esta semana. Vazio: a faixa some.",
    )

    class Meta:
        verbose_name = "configuração da loja"
        verbose_name_plural = "configurações da loja"

    def __str__(self):
        return "Configurações da loja"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def atual(cls):
        return cls.objects.filter(pk=1).first() or cls()


class Camiseta(models.Model):
    class Letra(models.TextChoices):
        ROCKER = "rocker", "Rocker"
        METAL = "metal", "Metal"
        GOTICA = "gotica", "Gótica"
        QUADRINHO = "quadrinho", "Quadrinho"
        VELOZ = "veloz", "Veloz"
        PIXEL = "pixel", "Pixel"

    nome = models.CharField(max_length=40)
    slug = models.SlugField(
        "endereço", unique=True, help_text="Preenchido sozinho. Aparece no link da peça."
    )
    preco = models.DecimalField(
        "preço (R$)",
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0)],
        help_text='Vazio: o site mostra "Preço sob consulta".',
    )
    preco_antigo = models.DecimalField(
        "preço antes da promoção (R$)",
        max_digits=8,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0)],
        help_text="Aparece riscado ao lado do preço. Vazio: sem promoção. Use só um preço que a peça já teve de verdade.",
    )
    descricao = models.TextField("descrição", max_length=600, blank=True)
    publicada = models.BooleanField(
        default=False, help_text="Desmarcada: só você vê, enquanto estiver no painel."
    )
    ordem = models.PositiveSmallIntegerField(default=0, help_text="Menor aparece primeiro.")

    cor = models.CharField(
        "cor da luz",
        max_length=7,
        default="#ff0f57",
        validators=[RegexValidator(r"^#[0-9a-fA-F]{6}$", "Use o formato #ff0f57.")],
        help_text="Cor da luz atrás da camiseta. Cores vivas funcionam melhor.",
    )
    letra = models.CharField(
        "letra do nome", max_length=12, choices=Letra.choices, default=Letra.ROCKER
    )
    modelo_3d = models.FileField(
        "modelo 3D",
        upload_to=caminho_modelo,
        blank=True,
        validators=[FileExtensionValidator(["glb"]), validar_modelo_3d],
        help_text="Arquivo .glb de até 25 MB (ideal: até 3 MB, para abrir rápido), com a frente virada para a câmera.",
    )

    # Só aparece no site o que estiver preenchido.
    estampa_frente = models.CharField("estampa da frente", max_length=120, blank=True)
    estampa_costas = models.CharField("estampa das costas", max_length=120, blank=True)
    estampa_mangas = models.CharField("estampa das mangas", max_length=120, blank=True)
    cor_tecido = models.CharField("cor do tecido", max_length=40, blank=True)
    tecido = models.CharField(max_length=120, blank=True, help_text="Ex.: 100% algodão")
    modelagem = models.CharField(max_length=60, blank=True, help_text="Ex.: Oversized")
    cuidados = models.CharField(
        "como lavar", max_length=200, blank=True, help_text="Ex.: Lavar do avesso, água fria"
    )
    atualizada_em = models.DateTimeField("atualizada em", auto_now=True)

    class Meta:
        ordering = ["ordem", "nome"]

    def __str__(self):
        return self.nome

    def get_absolute_url(self):
        return reverse("camiseta", args=[self.slug])

    @property
    def tinta(self):
        """Preto ou branco: o que der mais leitura em cima da cor da luz."""
        luz = _luminancia(self.cor)
        contraste_branco = 1.05 / (luz + 0.05)
        contraste_preto = (luz + 0.05) / (_luminancia(PRETO) + 0.05)
        return BRANCO if contraste_branco > contraste_preto else PRETO

    @property
    def letras(self):
        """Quantidade de letras, usada para o nome gigante caber na tela."""
        return max(len(self.nome), 4)

    @property
    def foto_de_perto(self):
        """A última foto da camiseta, usada no mural da página inicial."""
        fotos = list(self.fotos.all())
        return fotos[-1] if fotos else None

    def clean(self):
        if self.preco_antigo is not None and (self.preco is None or self.preco_antigo <= self.preco):
            raise ValidationError({"preco_antigo": "O preço antigo precisa ser maior que o preço atual."})

    @property
    def historia(self):
        """Paradas da camiseta 3D na página dela: (vista, título). Campo vazio não vira parada."""
        paradas = [
            ("frente", "Na frente", self.estampa_frente),
            ("costas", "Nas costas", self.estampa_costas),
            ("mangas", "Nas mangas", self.estampa_mangas),
            ("caimento", "No corpo", self.modelagem or self.tecido),
        ]
        return [(vista, titulo) for vista, titulo, preenchido in paradas if preenchido]

    @property
    def detalhes(self):
        campos = [
            "estampa_frente", "estampa_costas", "estampa_mangas", "cor_tecido",
            "modelagem", "tecido", "cuidados",
        ]
        return [
            (self._meta.get_field(campo).verbose_name, getattr(self, campo))
            for campo in campos
            if getattr(self, campo)
        ]

    # .all() de propósito: aproveita o prefetch_related feito nas views.
    @property
    def capa(self):
        return next(iter(self.fotos.all()), None)

    @property
    def esgotada(self):
        return not any(t.disponivel for t in self.tamanhos.all())

    @property
    def tem_medidas(self):
        return any(t.largura or t.comprimento or t.manga for t in self.tamanhos.all())


class Foto(models.Model):
    camiseta = models.ForeignKey(Camiseta, on_delete=models.CASCADE, related_name="fotos")
    imagem = models.ImageField(
        upload_to=caminho_foto,
        validators=[validar_foto],
        help_text="JPG, PNG ou WEBP de até 10 MB.",
    )
    legenda = models.CharField(
        max_length=120, help_text="O que aparece na foto. Ex.: Estampa das costas de perto"
    )
    ordem = models.PositiveSmallIntegerField(default=0, help_text="A menor é a capa.")

    class Meta:
        ordering = ["ordem", "id"]

    def __str__(self):
        return self.legenda

    def save(self, *args, **kwargs):
        if self.imagem and not self.imagem._committed:  # é um arquivo novo
            self.imagem = refazer_foto(self.imagem)
        super().save(*args, **kwargs)


class Tamanho(models.Model):
    camiseta = models.ForeignKey(Camiseta, on_delete=models.CASCADE, related_name="tamanhos")
    nome = models.CharField("tamanho", max_length=8, help_text="Ex.: P, M, G, GG")
    disponivel = models.BooleanField("tem em estoque", default=True)
    largura = models.DecimalField(
        "largura (cm)", max_digits=5, decimal_places=1, null=True, blank=True
    )
    comprimento = models.DecimalField(
        "comprimento (cm)", max_digits=5, decimal_places=1, null=True, blank=True
    )
    manga = models.DecimalField(
        "manga (cm)", max_digits=5, decimal_places=1, null=True, blank=True
    )
    ordem = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["ordem", "id"]
        constraints = [
            models.UniqueConstraint(fields=["camiseta", "nome"], name="tamanho_unico_por_camiseta")
        ]

    def __str__(self):
        return self.nome
