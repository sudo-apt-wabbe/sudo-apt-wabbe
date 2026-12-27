from .models import Camiseta, Configuracao


def dados_da_loja(request):
    """Deixa a configuração e o catálogo da sacola disponíveis nas páginas da loja."""
    rota = request.resolver_match
    if rota and rota.app_name == "admin":
        return {}

    camisetas = Camiseta.objects.filter(publicada=True).prefetch_related("fotos", "tamanhos")
    catalogo = {
        str(c.pk): {
            "nome": c.nome,
            "link": c.get_absolute_url(),
            "preco": float(c.preco) if c.preco is not None else None,
            "foto": c.capa.imagem.url if c.capa else None,
            "tamanhos": [t.nome for t in c.tamanhos.all() if t.disponivel],
        }
        for c in camisetas
    }
    return {"loja": Configuracao.atual(), "catalogo": catalogo}
