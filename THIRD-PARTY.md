# Third-party material

## Number reader (`chocabloc-questions/number-reader`)

**ONNX Model Zoo, `mnist-12`**
The first layers of the digit reader are the weights of this model, run in plain JavaScript.
Published under the MIT and Apache-2.0 licences. https://huggingface.co/onnxmodelzoo/mnist-12
Changed: last layer re-trained, all weights rounded to 8-bit whole numbers.
We rely on the Apache-2.0 licence; its text is in `licenses/Apache-2.0.txt`.

**Pen-Based Recognition of Handwritten Digits**
E. Alpaydin and F. Alimoglu. UCI Machine Learning Repository. doi:10.24432/C5MG6K.
Licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
Changed: used to tune the last layer's weights, and a sample of the strokes is kept for tests
(`tests/fixtures/pen-digits.json`, flipped to screen direction and rounded to whole numbers).
