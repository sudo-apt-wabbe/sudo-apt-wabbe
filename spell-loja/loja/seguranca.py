"""Peças de segurança que não vêm prontas no Django."""
from django.conf import settings

# Diz ao navegador de onde ele pode carregar cada coisa. Mesmo que alguém
# consiga enfiar um <script> na página, o navegador se recusa a rodar.
CSP = "; ".join(
    [
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval'",  # wasm: modelos 3D comprimidos
        "style-src 'self' 'unsafe-inline'",  # cores das peças e visualizador 3D
        "img-src 'self' data: blob:",
        "connect-src 'self' data: blob:",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ]
)


class CabecalhosDeSeguranca:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        resposta = self.get_response(request)
        resposta["Content-Security-Policy"] = CSP
        resposta["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if request.path.startswith(f"/{settings.ADMIN_URL}/"):
            resposta["Cache-Control"] = "no-store"
            resposta["X-Robots-Tag"] = "noindex, nofollow"
        return resposta


def ip_do_visitante(request):
    """IP real de quem está acessando, usado para bloquear invasores.

    O cabeçalho X-Forwarded-For pode ser falsificado, então só confiamos na
    parte que foi escrita pelos nossos próprios proxies (as últimas posições).
    """
    qtd = settings.QTD_PROXIES
    if qtd:
        ips = request.META.get("HTTP_X_FORWARDED_FOR", "").split(",")
        if len(ips) >= qtd and ips[-qtd].strip():
            return ips[-qtd].strip()
    return request.META.get("REMOTE_ADDR")
