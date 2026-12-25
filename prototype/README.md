# Press prototype

Throwaway code that answers one question before the product is built: can Press run from a single
program file on a server with 1 vCPU and 512 MB of RAM? It is not the start of the product code and
will not be reused as it is.

It serves one Astro page whose text comes from SQLite, and resizes pictures with sharp in a separate
background process. A small process manager unpacks the files on first start and restarts whatever
dies.

## Try it

Needs Linux x64 with glibc and Bun 1.5.0.

```sh
bun install --frozen-lockfile
bun run build
./dist/press --data ./data --port 3000
# in another terminal
./dist/press set-content "Hello" "Some text" --data ./data
./dist/press add-image photo.jpg --data ./data
```

## Check it

| Command            | What it does                                                                |
| ------------------ | --------------------------------------------------------------------------- |
| `bun run check`    | Format, lint and types                                                      |
| `bun run test`     | Unit and property tests                                                     |
| `bun run test:e2e` | Tests against the built program (build first)                               |
| `bun run measure`  | Empty-server start and memory in a 512 MB container (needs Docker and root) |

## Known limits

- Does not start on musl systems such as Alpine; the system reports "no such file or directory".
- A very tall picture gets narrower versions, because a WebP side cannot exceed 16383 pixels.
- A 16-bit interlaced PNG is refused when it needs more than 96 MB uncompressed (12 megapixels with
  transparency, 16 without), to stay within the memory target.
- A 24 megapixel progressive CMYK JPEG is still accepted and takes memory just past the target (345 MB
  in a short run against 340).
- A web process that hangs without dying is not noticed.
- Messages are in English only, and there is no upload, login or editor.
- Not tested on a rented server, on ARM, or with PostgreSQL.
