#!/usr/bin/env bash
# Gets the pinned lampac-extra modules, makes the data folders and a random root password for Lampac, and starts it all.
# Read the diff of lampac-extra before moving EXTRA_REV: its C# runs inside the Lampac process.
set -euo pipefail
cd "$(dirname "$0")"
EXTRA_REV=5a9ad27f4364205d419d758cfe626fe64677ac7e

[ -d extra/.git ] || git clone -q https://github.com/TrueNihilisme/lampac-extra extra
git -C extra cat-file -e "$EXTRA_REV" 2>/dev/null || git -C extra fetch -q origin
git -C extra checkout -q --detach "$EXTRA_REV"

mkdir -p cache database dubs-data
[ -e passwd ] || (umask 077; openssl rand -hex 24 > passwd)
# the containers run as uid 1000; Docker on macOS maps the owner by itself
if [ "$(uname)" = Linux ]; then
    if [ "$(id -u)" = 0 ]; then chown 1000:1000 cache database dubs-data passwd
    elif [ "$(id -u)" != 1000 ]; then sudo chown 1000:1000 cache database dubs-data passwd
    fi
fi
chmod -R a+rX init.conf catalog plugin dubs extra

docker compose up -d
docker compose ps
