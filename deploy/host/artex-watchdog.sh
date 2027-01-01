#!/bin/bash
# Watchdog панели ARTEX: чистит стейл-сокеты admin.rpc (причина crash-loop'ов)
# и поднимает панель/раннер, если они упали.
set -uo pipefail
# 1) Стейл-сокеты solana-test-validator в таск-каталогах ломают execpriv-подготовку.
find /opt/artex/data/tasks -name admin.rpc -type s -delete 2>/dev/null || true
# 2) Панель должна отвечать; иначе рестарт (Docker сам перезапустит по restart-policy,
#    здесь страховка для контейнера без restart:always).
if ! curl -sS -m 8 http://127.0.0.1:8787/api/health >/dev/null 2>&1; then
  docker start artex-artex-1 >/dev/null 2>&1 || true
fi
if ! docker inspect -f '{{.State.Health.Status}}' artex-artex-runner-1 2>/dev/null | grep -q healthy; then
  docker start artex-artex-runner-1 >/dev/null 2>&1 || true
fi
