from django.shortcuts import get_object_or_404, render
from django.views.decorators.http import require_safe

from .models import Camiseta


@require_safe  # estas páginas só mostram coisas, então só aceitam GET
def inicio(request):
    camisetas = Camiseta.objects.filter(publicada=True).prefetch_related("fotos", "tamanhos")
    return render(request, "loja/inicio.html", {"camisetas": camisetas})


@require_safe
def camiseta(request, slug):
    camisetas = Camiseta.objects.prefetch_related("fotos", "tamanhos")
    # Rascunhos só aparecem para quem entrou no painel com as duas etapas.
    if not (request.user.is_staff and request.user.is_verified()):
        camisetas = camisetas.filter(publicada=True)
    peca = get_object_or_404(camisetas, slug=slug)
    outras = Camiseta.objects.filter(publicada=True).exclude(pk=peca.pk)
    return render(request, "loja/camiseta.html", {"c": peca, "outras": outras})
