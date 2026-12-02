# adservers

To install dependencies:

```bash
bun install
```

To regenerate `adservers.txt`, `adservers.yaml` and `adservers-N.txt` (100,000 lines each):

```bash
bun src/index.ts
```

The `update` workflow runs this daily at 16:00 UTC and commits the result.

This project was created using `bun init` in bun v1.1.17. [Bun](https://bun.sh) is a fast all-in-one JavaScript runtime.
