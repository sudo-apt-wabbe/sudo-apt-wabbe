"""Apaga do disco os arquivos que foram trocados ou excluídos no painel."""
from django.db import transaction
from django.db.models.signals import post_delete, pre_save
from django.dispatch import receiver

from .models import Camiseta, Foto

CAMPO = {Camiseta: "modelo_3d", Foto: "imagem"}


def _apagar(arquivo):
    if arquivo:
        # Só apaga depois que o banco confirmar a mudança.
        transaction.on_commit(lambda: arquivo.storage.delete(arquivo.name))


@receiver(pre_save, sender=Camiseta)
@receiver(pre_save, sender=Foto)
def ao_trocar(sender, instance, **kwargs):
    antigo = sender.objects.filter(pk=instance.pk).first()
    if antigo:
        arquivo = getattr(antigo, CAMPO[sender])
        if arquivo != getattr(instance, CAMPO[sender]):
            _apagar(arquivo)


@receiver(post_delete, sender=Camiseta)
@receiver(post_delete, sender=Foto)
def ao_excluir(sender, instance, **kwargs):
    _apagar(getattr(instance, CAMPO[sender]))
