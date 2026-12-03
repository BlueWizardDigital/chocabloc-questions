# Number reader weights

`node scripts/number-reader/train.mjs <folder>` makes `src/number-reader/weights.ts` and
`tests/fixtures/pen-digits.json`. Plain Node, no packages. It needs `gzip` on the path, to open the `.Z` files.

The folder holds three downloads:

- `mnist-12.onnx`: https://huggingface.co/onnxmodelzoo/mnist-12 (26 KB)
- `pendigits-orig.tra.Z` and `pendigits-orig.tes.Z`: https://archive.ics.uci.edu/ml/machine-learning-databases/pendigits/

What it does:

1. Reads the six weight tensors out of the `.onnx` file.
2. Draws each pen digit as a 28 x 28 picture (the same drawing as `src/number-reader/index.ts`) at pen widths 0.9 and 1.3.
3. Re-trains only the last layer, starting from the original one: 5 passes of plain gradient steps, a fixed seed,
   on the 30 training writers. The 14 test writers are never trained on.
4. Stores the weights as whole numbers (int8, one scale per tensor), measures the accuracy of exactly that, and
   refuses to write anything under 97% on the test writers.
5. Writes the fixture: 20 samples of each digit from the test writers, evenly spaced (not picked by score), in screen
   direction (the pen data's y axis points up, so it is flipped), moved to the top left, whole numbers.

The pictures and first layers come from `src/number-reader/model.ts` (no imports), which `train.mjs` transpiles with the
repo's `typescript` package and runs. The reader runs the same file, so the two can't drift apart. Credits: `THIRD-PARTY.md`.
