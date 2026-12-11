# Mariz Hambúrgueres · site de cardápio e pedidos

Site estático (HTML, CSS e JavaScript puro, sem dependências) com o cardápio completo da Mariz Hambúrgueres, montagem do lanche e envio do pedido pronto para o WhatsApp.

**Site:** https://murilofeitosa.github.io/mariz-hamburgueres/

## Recursos

- Cardápio completo em uma página: 12 tradicionais, 5 premium e 6 adicionais, com barra de categorias fixa que acompanha a rolagem
- Busca instantânea (ignora acentos: "file" encontra "Filé Mignon")
- Preços para **pão bola** ou **pão árabe**, com o preço do outro pão sempre visível
- Ilustração de cada lanche montada a partir dos ingredientes (SVG original, sem fotos externas)
- Janela de personalização: pão, adicionais, observações e quantidade (vira "bottom sheet" no celular)
- Pedido salvo no navegador, barra "Ver pedido" fixa no celular
- Checkout com entrega ou retirada, forma de pagamento, troco validado e chave Pix opcional
- Nome e endereço do cliente lembrados para o próximo pedido
- Status "Aberto até…" / "Abre amanhã às…" calculado pelos horários configurados, com aviso no pedido quando está fechado
- Mensagem do WhatsApp formatada com itens, adicionais, observações, subtotal, entrega e total
- Acessível: navegação por teclado, foco visível, diálogos nativos, respeita "reduzir movimento"
- SEO: dados estruturados de restaurante (Google), prévia de link para WhatsApp/Instagram, ícone de app
- Fontes hospedadas no próprio site (Fraunces e Manrope, licença OFL): sem depender do Google Fonts

## Antes de publicar

Edite **`js/config.js`**:

| Campo | O que colocar |
|-------|---------------|
| `whatsapp` | Número real: `55` + DDD + número (ex.: `5588912345678`) |
| `whatsappExibicao` | Como o número aparece no site |
| `endereco` / `cidade` / `mapsLink` | Endereço real (`""` oculta). Sem `mapsLink`, o site gera um link de busca no Google Maps |
| `instagram` | Usuário sem `@` (opcional) |
| `horarios` | Dias e horários; pode passar da meia-noite |
| `taxaEntrega` | Valor fixo, ou `0` para "a combinar" |
| `formasPagamento` | Lista exibida no checkout |
| `pixChave` | Chave Pix mostrada quando o cliente escolhe Pix (opcional) |
| `siteUrl` | Endereço final do site |

Para alterar **preços ou itens**, edite `js/data.js`. Para mudar quais lanches aparecem em "Mais pedidos", use `destaque: true`.

> Se mudar o endereço do site, atualize também as tags `og:url`, `og:image` e `canonical` no `index.html`.

## Publicar no GitHub Pages

O workflow `.github/workflows/pages.yml` publica o site a cada `push` na `main`.

Em **Settings → Pages → Build and deployment → Source**, escolha **GitHub Actions**.

> Importante: envie as pastas pelo `git` (ou arrastando a **pasta inteira** no GitHub). Criar arquivos com "Add file → Create new file" usando nomes como `assets/img` gera um arquivo em vez de uma pasta, e as imagens somem.

## Estrutura

```
mariz-hamburgueres/
├── index.html
├── manifest.webmanifest
├── css/style.css
├── js/
│   ├── config.js        ← dados do estabelecimento (EDITE)
│   ├── data.js          ← cardápio e preços
│   ├── burger-art.js    ← gerador das ilustrações SVG
│   └── app.js           ← cardápio, pedido, WhatsApp
├── assets/
│   ├── img/             ← marca, favicon, ícones e prévia de compartilhamento
│   └── fonts/           ← Fraunces e Manrope (OFL)
├── tools/
│   ├── build-images.js  ← regenera os SVG de assets/img
│   └── og-image.html    ← arte da prévia de compartilhamento (1200×630)
└── .github/workflows/pages.yml
```

## Regenerar imagens

```bash
node tools/build-images.js
# prévia de compartilhamento (precisa de um servidor local rodando na raiz):
npx playwright screenshot --viewport-size=1200,630 http://localhost:8000/tools/og-image.html assets/img/og-image.png
```

## Testar localmente

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Licença

Uso livre para a Mariz Hambúrgueres. Fontes sob SIL Open Font License (veja `assets/fonts/`). Ícones: Lucide (ISC).
