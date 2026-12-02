#!/bin/sh
# Gera dist/index.html (arquivo único, sem dependências) e copia o emulador para a ponte
cd "$(dirname "$0")"
{
  printf '<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#090909"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">\n<title>ONOOBI Agro GPS Pro</title>\n<style>\n'
  cat src/style.css
  printf '</style></head><body>\n'
  cat src/body.html
  printf '<script>\n'
  cat ../shared/simgame.js src/01_core.js src/02_geo.js src/03_coverage.js src/04_link.js src/05_guidance.js src/06_px_assistant.js src/07_render2d.js src/08_render3d.js src/09_twin.js src/10_equipment.js src/11_automation.js src/12_planner.js src/13_ops.js src/14_ui.js src/15_console.js src/16_sync.js src/17_display.js src/18_plus.js src/99_boot.js
  printf '</script></body></html>\n'
} > dist/index.html
mkdir -p ../bridge/app && cp dist/index.html ../bridge/app/index.html && cp ../shared/simgame.js ../bridge/simgame.js
echo "dist/index.html: $(wc -c < dist/index.html) bytes"
