#!/usr/bin/env bash
set -euo pipefail

data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
engine_root="${NOX_ENGINE_ROOT:-$data_home/nox-engines}"
micromamba="$engine_root/bin/micromamba"
archive="$engine_root/downloads/micromamba-linux-64.tar.bz2"
xtb_prefix="$engine_root/xtb"
mamba_root="$engine_root/mamba"

mkdir -p "$engine_root/bin" "$engine_root/downloads" "$mamba_root"

if [[ ! -x "$micromamba" ]]; then
  curl --fail --location --silent --show-error --retry 3 --retry-delay 2 \
    "https://micro.mamba.pm/api/micromamba/linux-64/latest" \
    --output "$archive"
  tar -xjf "$archive" -C "$engine_root" bin/micromamba
  chmod 0755 "$micromamba"
fi

export MAMBA_ROOT_PREFIX="$mamba_root"

if [[ -x "$xtb_prefix/bin/xtb" ]]; then
  "$micromamba" install --yes --prefix "$xtb_prefix" \
    --channel conda-forge --strict-channel-priority "xtb=6.7.1"
else
  "$micromamba" create --yes --prefix "$xtb_prefix" \
    --channel conda-forge --strict-channel-priority "xtb=6.7.1"
fi

"$xtb_prefix/bin/xtb" --version
