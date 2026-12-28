#!/usr/bin/env bash

set -euo pipefail

for attempt in 1 2 3; do
    if git lfs fetch --include= --exclude= origin HEAD; then
        exit 0
    fi

    if (( attempt == 3 )); then
        echo 'Git LFS fetch failed after 3 attempts.' >&2
        exit 1
    fi

    delay=$((attempt * 3))
    echo "Git LFS fetch failed; retrying in ${delay}s." >&2
    sleep "$delay"
done
