from django import forms
from django.contrib import admin
from django.contrib.auth.models import Group
from django.utils.html import format_html

from .models import Camiseta, Configuracao, Foto, Tamanho

admin.site.unregister(Group)


class CamisetaForm(forms.ModelForm):
    class Meta:
        model = Camiseta
        fields = "__all__"
        widgets = {
            "cor": forms.TextInput(attrs={"type": "color"}),
            "descricao": forms.Textarea(attrs={"rows": 4}),
            "modelo_3d": forms.ClearableFileInput(attrs={"accept": ".glb"}),
        }


class FotoInline(admin.TabularInline):
    model = Foto
    extra = 1
    fields = ["previa", "imagem", "legenda", "ordem"]
    readonly_fields = ["previa"]

    @admin.display(description="prévia")
    def previa(self, foto):
        if not foto.pk:
            return "-"
        return format_html('<img src="{}" alt="" class="previa">', foto.imagem.url)


class TamanhoInline(admin.TabularInline):
    model = Tamanho
    extra = 1


@admin.register(Camiseta)
class CamisetaAdmin(admin.ModelAdmin):
    form = CamisetaForm
    inlines = [FotoInline, TamanhoInline]
    list_display = ["nome", "preco", "preco_antigo", "publicada", "ordem", "tem_3d", "atualizada_em"]
    list_editable = ["preco", "preco_antigo", "publicada", "ordem"]
    search_fields = ["nome"]
    prepopulated_fields = {"slug": ["nome"]}
    fieldsets = [
        (None, {"fields": ["nome", "slug", "preco", "preco_antigo", "descricao", "publicada", "ordem"]}),
        ("Visual", {"fields": ["cor", "letra", "modelo_3d"]}),
        (
            "Detalhes da peça",
            {
                "description": "Só aparece no site o que você preencher.",
                "fields": [
                    "estampa_frente", "estampa_costas", "estampa_mangas", "cor_tecido",
                    "modelagem", "tecido", "cuidados",
                ],
            },
        ),
    ]

    @admin.display(description="3D", boolean=True)
    def tem_3d(self, camiseta):
        return bool(camiseta.modelo_3d)


@admin.register(Configuracao)
class ConfiguracaoAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return super().has_add_permission(request) and not Configuracao.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
