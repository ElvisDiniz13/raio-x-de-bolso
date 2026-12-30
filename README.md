# Raio-X de bolso 🩻

![Tela inicial com a mão de demonstração](docs/capa.jpg)

Um "raio-X" de brincadeira que roda no navegador: aponte a câmera para a mão, para uma pessoa ou para um bicho e veja ossos de radiografias reais se mexendo junto.

**[Abrir o app](https://elvisdiniz13.github.io/raio-x-de-bolso/)** no computador ou no celular

> É brincadeira: o app encaixa radiografias de outras pessoas e animais sobre a sua imagem. Não há radiação nem valor médico.

## O que ele faz

- Reconhece mãos, corpo, rosto e animais em tempo real
- Encaixa e deforma cada osso para seguir a pose
- Funciona com câmera, foto ou vídeo
- Tem quatro estilos de filme: Filme, Negativo, Azul e Aeroporto
- Tem um controle que vai da pele até só os ossos, e uma placa móvel que mostra o raio-X só dentro da moldura
- Salva a chapa como imagem

## Privacidade

A imagem da câmera é processada no próprio aparelho e não é enviada a nenhum servidor. O navegador baixa da internet só os modelos de detecção (Google), parte do MediaPipe (jsDelivr) e a fonte (Google Fonts).

## Como rodar

Não há instalação nem etapa de build. A página só precisa ser servida por HTTP:

```bash
python -m http.server 8000
```

Abra `http://localhost:8000` no Chrome, Edge ou Safari. Na primeira vez que a câmera ou uma foto é aberta, são baixados cerca de 37 MB. Fora do `localhost`, a câmera exige HTTPS.

## Como funciona

| Arquivo | Papel |
|---|---|
| `app.js` | Fonte de imagem, laço de quadros e controles |
| `visao.js` | Detecção, suavização entre quadros e encaixe do esqueleto dos animais |
| `olheiro.js` | Web Worker que roda os modelos, para a imagem não travar |
| `ossos.js` | Geometria e mão de demonstração |
| `esqueleto.js` | Posiciona e deforma cada peça de radiografia |
| `filme.js` | Efeito de chapa radiográfica em WebGL 2 |
| `chapas/`, `chapas-meta.js` | Recortes de radiografias e seus pontos de encaixe |

A detecção usa o [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Hand, Pose e Face Landmarker, EfficientDet-Lite0 e DeepLab v3).

## Feito com o Claude

O projeto foi desenvolvido com o Claude, da Anthropic.

## Licenças

O código é MIT. As radiografias e o MediaPipe têm licenças próprias: veja [CREDITOS.md](CREDITOS.md).
