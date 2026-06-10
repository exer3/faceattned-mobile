# Drop your face-embedding model here

AttendFace expects an **ONNX** face-recognition model that turns a 112×112 face
crop into an embedding vector.

## Steps

1. Download a model. Good options:
   - **MobileFaceNet** (small, fast, 112×112 input, 128-d output) — recommended for on-device.
   - **ArcFace / glint360k r100** (larger, 112×112 input, 512-d output) — higher accuracy.
2. Convert/export it to ONNX if it isn't already (`.onnx`).
3. Save it in this folder as:

   ```
   assets/models/mobilefacenet.onnx
   ```

   (or change `MODEL_FILENAME` in `src/constants/index.ts` to match your file).

4. Set `EMBEDDING_SIZE` in `src/constants/index.ts` to your model's output size
   (MobileFaceNet = 128, ArcFace = 512).

5. In `src/model/faceEmbedder.ts`:
   - Uncomment the `import MODEL_MODULE from '../../assets/models/mobilefacenet.onnx';`
     line (and remove the `const MODEL_MODULE = null;` placeholder).
   - Implement `preprocess()` (decode → crop → resize → normalize). See the TODO there.

Until a model is present the app runs in **DEMO mode** (recognition is simulated)
so you can still click through the whole flow.

> ⚠️ Model files are large and are **git-ignored** by default (see `.gitignore`).
> Distribute them out-of-band or via Git LFS; do not commit large binaries.
