# ONOOBI Agro GPS Pro — v2.3

Central de comando agrícola para Farming Simulator 25: mod + serviço de comunicação no PC + app para celular/tablet.

## O que há no pacote
| Pasta/arquivo | O que é |
|---|---|
| `FS25_AgroNavPro.zip` | Mod do jogo (copie sem descompactar para a pasta `mods`) |
| `bridge/` | Serviço de comunicação (Node.js 18+, sem dependências) e o app pronto em `bridge/app/index.html` |
| `app/` | Código-fonte do app (`src/`), `build.sh` e `dist/index.html` |
| `shared/simgame.js` | Emulador do jogo usado pelo simulador do app e pelo modo `--fake` |
| `tests/` | Testes de integração (`node --test tests/integration.test.js`) e de interface (Playwright, incluindo `disp_test.py` e `bridge_multi.py` para várias telas) |
| `mod_source/` | Fonte do mod (Lua + modDesc) |

## Instalação
1. Copie `FS25_AgroNavPro.zip` para `Documentos\My Games\FarmingSimulator2025\mods` e ative no savegame.
2. Instale o Node.js 18+ no PC do jogo.
3. Abra `bridge\INICIAR_PONTE.bat`. A janela mostra o **PIN** e o endereço (ex.: `http://192.168.0.15:8770`). Libere a porta no Firewall (rede privada).
4. No celular/tablet, no mesmo Wi-Fi, abra o endereço. O app detecta o serviço; em **Menu › Conexão**, digite o PIN.
5. Entre num trator no jogo. O selo no topo mostra `FS25 · xx ms`.

Testar sem o jogo: `node bridge/server.js --fake` (o serviço imita o mod pelo mesmo protocolo de arquivos).

## Recursos opcionais (`bridge/config.json`, veja `config.example.json`)
- **Busca na internet:** `anthropicKey` (ficha técnica com fonte por campo) e `braveKey` (fotos candidatas e manuais). Chaves suas; sem elas o app funciona com os dados do jogo e fotos enviadas.
- **Imagem de catálogo do jogo:** `modsDir` (mods em .zip ou pasta) e `gameDir` (instalação do FS25, para `$data`). Lê DDS sem compressão, DXT1, DXT3 e DXT5; BC7 não.
- **Central multiplayer:** no PC do gerente, `INICIAR_CENTRAL.bat` com `central.json` (`central: true`, `centralToken`, `managerPin`). Em cada PC de operador, `upstream` = endereço da central e `upstreamToken` = mesmo token.

## Painel de comando (estilo monitor de cabine)
Patinagem (calculada pelas rodas), trator visto de cima com pressão dos pneus, transmissão (4x4 e bloqueios), pneus (Estrada/Campo/Auto) e navegação por ícones.
O FS25 base não tem 4x4 comutável, bloqueios de diferencial nem pressão de pneus: esses blocos aparecem quando o veículo tem um mod que ofereça isso.
A integração vem pronta para o VehicleControlAddon; se o seu mod usar outros nomes, ajuste `AgroNavPro.ADAPTERS` no Lua.
As cores verde/laranja do painel podem ser desligadas em Menu › Configurações › Visual.

## Monitor de cabine em várias telas (v2.2)
Um app só, aberto em quantas telas você quiser — cada uma mostra uma página, como os monitores de cabine.
- Abra pelo ícone de tela no topo, ou por **Menu › Monitor de cabine**. Endereço direto por página: `http://IP-DO-PC:8770/#monitor-trator` (também `orientacao`, `pulverizacao`, `plantio`, `colheita`, `implemento`, `guia-simples`, `menu`).
- Páginas padrão: Orientação (mapa com desvio em cm), Pulverização (taxa alvo × medida, tanque, bicos), Plantio (dosadores A/B, 3D, seções), Colheita (graneleiro, produtividade, tubo, transbordo), Trator (engates e TDP, motor, transmissão com velocidades A/B/C, tração, combustível, luzes, piloto, relógio), Implemento (desenho do implemento + coluna de comandos), Guia simples (barra de luz) e Menu de aplicações.
- **Barra de atalhos:** Configurar, Trabalho (abaixa e liga o implemento), Controle de seções, Piloto, Orientação, Linha rápida (A+ no rumo atual), Trocar linha (linhas salvas do talhão), Manobra automática, velocidades A/B/C e Menu.
- **Editor de páginas:** toque no nome da página (▾) › Editar: escolha a disposição (1, 3, 4, 5 ou 8 módulos) e o módulo de cada espaço. Temas: verde claro, noturno e monocromático.
- **Principal e espelho:** a primeira tela conectada é a principal — só ela pilota, roda as automações e fala no rádio. As outras são espelhos: mostram tudo em tempo real e os comandos tocados nelas vão para o jogo (ou para a principal). A ponte recusa comandos de direção vindos de um espelho. Se a principal fechar, um espelho assume. Dá para fixar a função em Menu › Sistema › Esta tela.
- No simulador, telas extras são abas/janelas do mesmo navegador. Contadores (ha, m, h) de uma tela espelho começam quando ela é aberta.
- **Cores (v2.3):** o app inteiro (barra superior, menus, botões, painel de comando, mapas 2D/3D e monitor) usa por padrão as cores de cabine: barra verde, fundo creme, módulos com título escuro, indicadores verdes, aba selecionada amarela, mapa claro com cobertura verde, sobreposição vermelha, falhas em amarelo e linha ativa azul. Para voltar ao visual preto e branco: Menu › Configurações › Visual e cobertura › Cores do app (ou Tema no monitor). No monitor há também a versão noturna.
- Desenho próprio: sem nomes, logotipos ou ícones de fabricantes.

## Ajustes se algo não bater na sua versão do FS25
- Direção espelhada: `STEER_SIGN = 1` em `scripts/AgroNavPro.lua`.
- Console do jogo: `anpCaps` lista as funções detectadas no veículo atual; `anpStatus` mostra o estado do protocolo.
- Erros da API aparecem no `log.txt` com `[AgroNavPro]`; o mod não trava o jogo.

## Recompilar o app
`sh app/build.sh` gera `app/dist/index.html` e copia para `bridge/app/`.
