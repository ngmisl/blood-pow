# blood-pow

[![CI](https://github.com/ngmisl/blood-pow/actions/workflows/ci.yml/badge.svg)](https://github.com/ngmisl/blood-pow/actions/workflows/ci.yml)
[![Blood: latest](https://img.shields.io/github/v/tag/anomalyco/blood?filter=v*&sort=semver&label=latest%20Blood&color=7a1f2b)](https://github.com/anomalyco/blood/releases)
[![WebAssembly: 74 KB](https://img.shields.io/badge/WebAssembly-74%20KB-2a9d8f)](web/web.blood)
[![Licence: MITNC-1.0](https://img.shields.io/badge/licence-MITNC--1.0-blue)](LICENSE)
[![Awesome Blood](https://img.shields.io/badge/Awesome-Blood-7a1f2b)](https://ngmisl.github.io/awesome-blood/)

Puts an email address on a public page so that reading it takes work. Written in
[Blood](https://github.com/anomalyco/blood), for the browser as WebAssembly.

Many pages hide an address behind a proof of work, and keep the address itself in their source, cut into pieces.
A bot that reads the source skips the work. Here the address is encrypted, and the key is the answer to
the puzzle: without the work there is nothing to read. No server is needed.

More tools and projects in Blood: [Awesome Blood](https://ngmisl.github.io/awesome-blood/).

## Use

    cd app && blood build --opt 3 -o ../blood_pow && cd ..
    sh web/build.sh                              # makes web/pow.wasm, needs wasm-ld (package lld)

    printf 'hello@example.com' | ./blood_pow lock 22
    Opening it from the start takes 2011840 tries.
    pow1.22.3d8q7ov8-JFiD8DyxGAN4jwp8khbPhKOF8sNrur62bMMhV0Q9xQ40Ydxju8kAGvUwxHVzdd3reXAS4uurfwz5Qc

Put `web/pow.js` and `web/pow.wasm` next to the page, and the locked text into it:

```html
<script src="pow.js"></script>
<script type="module">
  const { text, tries, ms } = await bloodPow("pow1.22.3d8q7o…", { wasm: "pow.wasm", onTries: (n, all) => {} });
</script>
```

[web/example.html](web/example.html) is a whole page. The work runs in a worker, so the page stays usable. A page with
a Content-Security-Policy has to allow `worker-src blob:` and `'wasm-unsafe-eval'`.

Each bit more doubles the work. The number is drawn at random, so one lock takes longer than another;
`lock` says how many tries it will be, and if that is too few, lock again.

| Where | Time for one try | The lock above |
|---|---|---|
| Browser, `pow.wasm` | 0.23 µs | 0.5 s |
| Browser, its own SHA-256 called once per try | 2.1 µs | about 4 s |
| `blood_pow open`, one core | 0.07 µs | 0.14 s |

Measured on one cloud computer with Chromium. A phone is slower; phones were not measured.

## What it does not do

- It keeps out bots that only read pages. Whoever runs the page's script, or this program, gets the address, and once they
  have it they have it: the lock is the same for every visitor.
- A graphics card or a special chip does SHA-256 far faster than a browser. This is a price, not a wall.
- It does not protect a form or a server. For that, a server has to hand out a new puzzle each time and check the answer.
- It is not for secrets. Anyone can open it; that is the point. The length of the text can be seen.

## How it works

`lock` draws a secret number below 2^bits and throws it away after use.

    n      = the number, as 8 bytes, little end first
    check  = SHA-256(salt, n, 0), the first 16 bytes
    key    = SHA-256(salt, n, 1)
    body   = ChaCha20-Poly1305(key, nonce: 12 zeros, extra data: salt, check, bits; text)
    locked = pow1.bits.base64url(salt, check, body)

Opening means trying one number after another until the check fits. Each lock has a new salt of 16 random bytes, so
no key is used twice and nothing can be worked out in advance. Up to 30 bits, texts up to 1,024 bytes.

SHA-256 and ChaCha20-Poly1305 come from Blood's standard library. The parts:

- [pow](pow/pow.blood): lock, search, open. As a package it asks for no permission at all.
- [app](app/main.blood): the program. It may read its input, draw random numbers, look at the clock and print.
- [web](web/web.blood): the two functions for the browser. The file imports nothing, so it can only calculate.

As a package in another Blood project:

    Dep { name: "pow", source: .Git { url: "https://github.com/ngmisl/blood-pow", branch: "main", path: "pow" } }

Take the latest Blood. Nothing here is pinned to a version.

## Tests

    blood test
    node web/check.mjs        # after both builds

7 tests in Blood: two texts locked by a second program, written in Python from the description above, open and come out
alike; the smallest and largest number for 1 to 12 bits; searching in pieces; wrong numbers; every single bit of a lock
changed; damaged and oversized input. The Node script opens texts of the program with `pow.wasm` through `pow.js`.
Nobody else has reviewed the format yet.

## Licence

[MITNC-1.0](LICENSE)
