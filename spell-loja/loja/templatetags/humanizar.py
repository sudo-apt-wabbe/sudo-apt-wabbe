from django import template

register = template.Library()


@register.filter
def reais(valor):
    """1234.5 vira R$ 1.234,50"""
    texto = f"{valor:,.2f}"
    return "R$ " + texto.replace(",", "_").replace(".", ",").replace("_", ".")
