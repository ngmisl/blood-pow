#!/bin/sh
# Builds web/pow.wasm. "z" makes it a third smaller than "3" and, measured in Node, not noticeably slower.
set -eu
cd "$(dirname "$0")"
blood build . --target wasm32-unknown-unknown --emit cdylib --opt z -o pow.wasm
