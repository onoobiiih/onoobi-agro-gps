#!/bin/sh
# Atualiza o app e o pacote de download a partir do projeto do app (pasta agronav ao lado).
set -e; SRC=${1:-../agronav}; cd "$(dirname "$0")/.."
sh "$SRC/app/build.sh" >/dev/null && cp "$SRC/app/dist/index.html" app/index.html
cp "$SRC/LEIA-ME.md" download/; cp "$SRC/shared/simgame.js" download/shared/
(cd "$SRC/bridge" && tar cf - --exclude=./data --exclude=./logs --exclude=./config.json --exclude=./fake_modSettings --exclude=./app .) | (cd download/bridge && tar xf -)
rm -rf download/app/src && cp -r "$SRC/app/src" "$SRC/app/build.sh" download/app/
echo "App e pacote atualizados."
