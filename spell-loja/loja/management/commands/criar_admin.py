"""Cria (ou recupera) o acesso ao painel: python manage.py criar_admin"""
from base64 import b32encode
from getpass import getpass

import qrcode
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django_otp.plugins.otp_static.models import StaticDevice, StaticToken
from django_otp.plugins.otp_totp.models import TOTPDevice


class Command(BaseCommand):
    help = "Cria ou recupera um administrador com login em duas etapas."

    def handle(self, *args, **options):
        Usuario = get_user_model()
        nome = input("Nome de usuário: ").strip()
        if not nome:
            raise CommandError("O nome de usuário não pode ficar vazio.")

        usuario = Usuario.objects.filter(username=nome).first() or Usuario(username=nome)
        if usuario.pk:
            resposta = input("Esse usuário já existe. Trocar senha e código do celular? (s/n) ")
            if resposta.lower() != "s":
                raise CommandError("Cancelado. Nada mudou.")

        senha = getpass("Senha (12+ caracteres, ela não aparece enquanto você digita): ")
        if senha != getpass("Repita a senha: "):
            raise CommandError("As senhas são diferentes.")
        try:
            validate_password(senha, usuario)
        except ValidationError as erro:
            raise CommandError(" ".join(erro.messages))

        with transaction.atomic():
            usuario.is_staff = usuario.is_superuser = usuario.is_active = True
            usuario.set_password(senha)
            usuario.save()

            TOTPDevice.objects.filter(user=usuario).delete()
            StaticDevice.objects.filter(user=usuario).delete()
            celular = TOTPDevice.objects.create(user=usuario, name="celular")
            reserva = StaticDevice.objects.create(user=usuario, name="reserva")
            codigos = [StaticToken.random_token() for _ in range(6)]
            for codigo in codigos:
                reserva.token_set.create(token=codigo)

        self.stdout.write("\n1) Abra o Google Authenticator (ou parecido) e leia o QR code:\n")
        qr = qrcode.QRCode(border=2)
        qr.add_data(celular.config_url)
        qr.print_ascii(out=self.stdout, invert=True)
        chave = b32encode(celular.bin_key).decode()
        self.stdout.write(f"Não conseguiu ler? Digite esta chave no app: {chave}")
        self.stdout.write("\n2) Guarde estes códigos em papel. Cada um funciona uma vez,")
        self.stdout.write("   caso você perca o celular:\n")
        for codigo in codigos:
            self.stdout.write(f"   {codigo}")
        self.stdout.write(self.style.SUCCESS("\nPronto! Já pode entrar no painel."))
