"""O site do painel: só entra quem tem senha E código do celular."""
import re

from django_otp.admin import OTPAdminAuthenticationForm, OTPAdminSite


class LoginForm(OTPAdminAuthenticationForm):
    def _chosen_device(self, user):
        """Descobre sozinho se o código é do celular (6 números) ou reserva."""
        codigo = self.cleaned_data.get("otp_token", "").strip()
        if re.fullmatch(r"\d{6}", codigo):
            return user.totpdevice_set.filter(confirmed=True).first()
        return user.staticdevice_set.filter(confirmed=True).first()


class PainelSpell(OTPAdminSite):
    login_form = LoginForm
    site_header = "SPELL"
    site_title = "Painel SPELL"
    index_title = "O que você quer atualizar?"

    def __init__(self, name="admin"):
        super().__init__(name)

    def get_app_list(self, request, app_label=None):
        apps = super().get_app_list(request, app_label)
        return sorted(apps, key=lambda app: app["app_label"] != "loja")  # loja primeiro
