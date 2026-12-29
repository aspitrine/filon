#!/bin/sh
# Règles du jeu. La partie est un gros bloc de mémoire : les tests demandent une pile plus grande.
set -eu
cd "$(dirname "$0")/game"
export PATH="$HOME/.blood/bin:$PATH"
ulimit -s 65520
exec blood test --engine native "$@"
