#!/bin/bash
# Läuft die langsamen Browser-Tests nacheinander (ein Browser zugleich).  Aufruf: sim/test/e2e/run-floors.sh [Präfix für Screenshots]
cd "$(dirname "$0")/../../.."
OUT=/home/bio-dev/bio-release/reports
PRE=${1:-floors}
node sim/test/e2e/floors-shots.js "$PRE" > $OUT/floors-shots.log 2>&1
for part in stairs lift rooms; do
  FLOORS_ONLY=$part BIO_V=1 node sim/test/e2e/floors.js > $OUT/floors-$part.log 2>&1
done
node sim/test/e2e/lmra.js > $OUT/lmra.log 2>&1
echo finished > $OUT/floors-chain.done
