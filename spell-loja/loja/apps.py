from django.apps import AppConfig
from django.contrib.admin import apps as admin_apps


class LojaConfig(AppConfig):
    name = "loja"
    default = True

    def ready(self):
        from . import sinais  # noqa: F401 (liga a limpeza de arquivos)


class PainelConfig(admin_apps.AdminConfig):
    default = False
    default_site = "loja.painel.PainelSpell"

    def ready(self):
        super().ready()
        # As chaves do celular não ficam no painel. Para trocar, use "criar_admin".
        from django.contrib import admin
        from django_otp.plugins.otp_static.models import StaticDevice
        from django_otp.plugins.otp_totp.models import TOTPDevice

        admin.site.unregister([StaticDevice, TOTPDevice])
