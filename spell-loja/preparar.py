"""Cria o arquivo .env com chaves secretas novas. Rode uma vez só."""
import secrets
from pathlib import Path

arquivo = Path(__file__).parent / ".env"

if arquivo.exists():
    print("O .env já existe. Não mexi em nada.")
else:
    endereco = "painel-" + secrets.token_hex(4)
    arquivo.write_text(
        f"SECRET_KEY={secrets.token_hex(50)}\n"
        "DEBUG=True\n"
        "ALLOWED_HOSTS=localhost,127.0.0.1\n"
        f"ADMIN_URL={endereco}\n"
        "QTD_PROXIES=0\n",
        encoding="utf-8",
    )
    arquivo.chmod(0o600)  # só o seu usuário consegue ler
    print("Arquivo .env criado.")
    print(f"Endereço do seu painel: http://127.0.0.1:8000/{endereco}/")
