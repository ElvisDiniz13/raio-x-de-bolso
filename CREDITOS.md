# Créditos e licenças de terceiros

A licença MIT deste repositório vale só para o código próprio. Os itens abaixo seguem as licenças indicadas.

## Radiografias (`chapas/`)

Imagens do Wikimedia Commons, recortadas, emendadas e com o contraste alterado. As peças derivadas de imagens CC BY-SA 4.0 seguem sob a mesma licença.

| Peças | Origem | Autor | Licença |
|---|---|---|---|
| `polegar`, `indicador`, `medio`, `anelar`, `minimo`, `palma` | [X-ray of normal hand](https://commons.wikimedia.org/wiki/File:X-ray_of_normal_hand_by_dorsoplantar_projection.jpg) | Mikael Häggström | CC0 |
| `antebraco`, `umero`, `femur`, `tibia`, `pe` | Outras radiografias da mesma série de exames normais | Mikael Häggström | CC0 |
| `torax` | [Normal PA chest radiograph](https://commons.wikimedia.org/wiki/File:Normal_posteroanterior_(PA)_chest_radiograph_(X-ray).jpg) | Mikael Häggström | CC0 |
| `pelve`, `vertebra` | [X-ray of the pelvis](https://commons.wikimedia.org/wiki/File:X-ray_of_the_pelvis_of_an_18_year_old_male_-_case_1_-_anteroposterior.jpg) | UC San Diego Health, Radiologia | Domínio público |
| `cranio` | [Paranasal sinuses radiograph](https://commons.wikimedia.org/wiki/File:Paranasal_sinuses_radiograph_occipitofrontal.jpg) | Ptrump16 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `perfil` | [Chevallet fracture, lateral view](https://commons.wikimedia.org/wiki/File:Chevallet_fracture_-_x-ray_lateral_view_of_skull_and_neck.jpg) | Sbks medicos | CC0 |
| `g_frente`, `g_costelas`, `g_escapula`, `g_antebraco` | [Radiografia lateral de gato](https://commons.wikimedia.org/wiki/File:Radiografia-lateral-gato.jpg) | AurelioAHeckert | Domínio público |
| `g_torax` | [Radiografia ventro-dorsal de gato](https://commons.wikimedia.org/wiki/File:Radiografia-ventro-dorsal-gato.jpg) | AurelioAHeckert | Domínio público |
| `g_tras`, `g_cauda`, `g_pelve`, `g_femur`, `g_tibia` | [Cat Spine Xray](https://commons.wikimedia.org/wiki/File:Cat_Spine_Xray_Img_1.jpg) | Ferndale Veterinary Clinic | Domínio público |
| `g_cranio`, `g_face` | [Head's cat radiography](https://commons.wikimedia.org/wiki/File:Head%C2%B4s_cat_radiography.jpg) | Santamarcanda | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `g_pata` | [Dog's paw X-ray](https://commons.wikimedia.org/wiki/File:Dogs_paw_y-ray_ap.jpg) | Bahnsen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `ave` | [Toter Vogel](https://commons.wikimedia.org/wiki/File:Toter-vogel_hg.jpg) | Hannes Grobe | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

## MediaPipe

`lib/vision_bundle.js` e `wasm/vision_wasm_internal.js` vêm do pacote [`@mediapipe/tasks-vision` 0.10.21](https://www.npmjs.com/package/@mediapipe/tasks-vision), do Google, sob a [licença Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). No primeiro, foi retirada só a linha final que aponta para o mapa de código.

Os modelos de detecção não estão no repositório: o app os baixa dos endereços oficiais do Google.
