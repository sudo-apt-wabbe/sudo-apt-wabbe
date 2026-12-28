# SPELL: site da loja

Loja em Django com vitrine 3D, sacola e painel do administrador protegido.

## Rodar no seu computador

Precisa do Python 3.12 ou mais novo. No terminal, dentro desta pasta:

```bash
python -m venv venv
.\venv\Scripts\activate          # Windows (se der erro de permissão, veja abaixo)
source venv/bin/activate         # Linux ou Mac

pip install -r requirements.txt
python preparar.py               # cria o .env e mostra o endereço secreto do painel
python manage.py migrate         # cria o banco de dados
python manage.py carregar_exemplo  # opcional: coloca as 5 camisetas provisórias
python manage.py criar_admin     # cria seu login (deixe o Google Authenticator à mão)
python manage.py runserver
```

Se o PowerShell não deixar ativar o venv, pule essa linha e troque `python` por
`.\venv\Scripts\python.exe` nos comandos seguintes.

- Loja: http://127.0.0.1:8000/
- Painel: o endereço que o `preparar.py` mostrou (também está no `.env`, em `ADMIN_URL`)

## Usar o painel

| Quero... | Onde |
|---|---|
| Mudar preço, texto, fotos, 3D ou tamanhos | Camisetas > clique na peça |
| Tirar uma peça do ar | Desmarque "publicada" |
| Marcar tamanho sem estoque | Desmarque "tem em estoque" no tamanho |
| Receber pedidos no WhatsApp | Configurações da loja > WhatsApp |

O modelo 3D precisa ser **.glb** (no Blender: File > Export > glTF 2.0, formato
"glTF Binary"), de até 25 MB (o ideal é até 3 MB, para abrir rápido no celular), com a frente da camiseta virada para a câmera.

Perdeu o celular? Entre com um código reserva no lugar do código do celular. Depois
rode `python manage.py criar_admin` com o mesmo usuário para gerar tudo de novo.

## Onde fica cada coisa

| Arquivo | O que faz |
|---|---|
| `loja/models.py` | O que uma camiseta tem (as tabelas do banco) |
| `loja/views.py` | As páginas da loja |
| `loja/admin.py` | As telas do painel |
| `loja/painel.py` | Login com senha e código do celular |
| `loja/arquivos.py` | Conferência das fotos e dos modelos 3D enviados |
| `loja/seguranca.py` | Regras para o navegador e IP do visitante |
| `loja/templates/loja/` | HTML |
| `loja/static/loja/` | CSS, JavaScript e fontes |
| `loja/static/loja/icones.svg` | Todos os ícones do site |
| `loja/static/loja/roleta.js` | Roleta 3D da página inicial (os ajustes ficam no começo do arquivo) |
| `loja/static/loja/historia.js` | Página da camiseta que gira com a rolagem (ângulo e zoom de cada parada no começo do arquivo) |
| `loja/static/loja/camiseta3d.js` | Carregamento e luz das camisetas, usado pelas duas páginas acima |
| `loja/static/loja/estrela.js` | Estrela de vidro e anéis |
| `loja/static/loja/vento.js` | Vento da roleta (força e direção no começo do arquivo) |
| `loja/static/loja/mural.js` | Fileira de fotos da página inicial |

Rodar os testes: `python manage.py test`

## Antes de publicar

1. No servidor, crie um `.env` novo com `python preparar.py` e mude `DEBUG=False`,
   `ALLOWED_HOSTS=seu-endereco` e `QTD_PROXIES` (1 no PythonAnywhere).
2. Rode `migrate`, `collectstatic`, `criar_admin` e `python manage.py check --deploy`.
3. Configure o servidor para entregar a pasta `media/` no endereço `/media/`.
4. Use HTTPS. Com `DEBUG=False`, o site só funciona assim.
5. Faça cópias de `db.sqlite3` e `media/` com frequência. Eles não vão para o GitHub.

GitHub Pages não serve aqui, porque ele não roda Python.
