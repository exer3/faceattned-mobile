# AttendFace

An offline-first **Expo (React Native + TypeScript)** app for iOS and Android that
takes student attendance using **on-device face recognition**. No cloud, no servers —
faces, embeddings, and attendance records never leave the device.

- **Live face detection:** `react-native-vision-camera` + `react-native-vision-camera-face-detector` (+ `react-native-worklets` / `react-native-reanimated`).
- **Face recognition:** a bundled face-embedding model (MobileFaceNet / ArcFace) in **ONNX** format, run with `onnxruntime-react-native`. Each detected face is cropped, embedded (128–512-d vector), and compared.
- **Matching:** cosine similarity vs. every enrolled student. Best match above a configurable threshold (default **0.6**) ⇒ **present**; everyone unmatched ⇒ **absent**.
- **Storage:** `expo-sqlite` (relational data) + `expo-file-system` (reference photos), fully offline.

> ⚠️ This app processes **biometric data of students, many of whom may be minors.**
> Read [Privacy, legal & ethical duties](#privacy-legal--ethical-duties) **before** any real use.

---

## Why this can't run in Expo Go

Expo Go ships a **fixed** set of native modules. AttendFace depends on custom native
code that is **not** in Expo Go and cannot be added at runtime:

- `react-native-vision-camera` (+ the Nitro-based face detector) — custom camera/native views,
- `onnxruntime-react-native` — a native ML inference runtime,
- `react-native-worklets` / `react-native-reanimated` v4 — a custom Babel/native worklets runtime.

You therefore need a **custom development build** (a.k.a. *dev client*) created with **EAS Build**
or a local prebuild. Everything below assumes that.

---

## Prerequisites

- **Node 18+** and npm (developed on Node 24 / npm 11).
- An **Expo account** and the EAS CLI: `npm i -g eas-cli` then `eas login`.
- **Android:** a device with USB debugging, or Android Studio. **iOS:** a Mac with Xcode + an Apple Developer account (for device builds).

---

## 1. Install

```bash
git clone <your-repo> AttendFace
cd AttendFace
npm install
```

## 2. Drop in a face-recognition model

The repo ships **without** a model (they're large binaries and are git-ignored). The app
runs in clearly-labelled **DEMO mode** until you add one — see [Recognition modes](#recognition-modes).

1. Get a face-embedding model in **ONNX** format:
   - **MobileFaceNet** — small/fast, 112×112 input, **128-d** output (recommended on-device).
   - **ArcFace** (e.g. glint360k r100) — larger, 112×112 input, **512-d** output, higher accuracy.
2. Save it as:
   ```
   assets/models/mobilefacenet.onnx
   ```
   (or change `MODEL_FILENAME` in `src/constants/index.ts`).
3. Set `EMBEDDING_SIZE` in `src/constants/index.ts` to your model's output dim (128 or 512).
4. In `src/model/faceEmbedder.ts`:
   - Uncomment `import MODEL_MODULE from '../../assets/models/mobilefacenet.onnx';`
     and delete the `const MODEL_MODULE = null;` placeholder.
   - Implement `preprocess()` (decode → crop → resize → normalize → NCHW tensor). The
     stub documents exactly what's expected. See [Implementing real recognition](#implementing-real-recognition).

See [`assets/models/README.md`](assets/models/README.md) for details.

## 3. Create an EAS development build

```bash
eas build:configure          # one-time, if you haven't already

# Android (.apk you can sideload onto a device/emulator)
eas build --profile development --platform android

# iOS (requires Apple Developer account; installs to a registered device)
eas build --profile development --platform ios
```

The `development` profile (see `eas.json`) sets `developmentClient: true` and internal
distribution. When the build finishes, EAS gives you a QR code / install link.

> **Local alternative (no EAS):** with Android Studio / Xcode installed you can run
> `npx expo run:android` or `npx expo run:ios`, which prebuilds the native projects and
> installs a dev build directly. (`/ios` and `/android` are git-ignored.)

## 4. Run on a physical device

1. Install the dev build from step 3 on your phone.
2. Start the bundler:
   ```bash
   npm start          # = expo start --dev-client
   ```
3. Open the **AttendFace dev build** on the phone (not Expo Go) and scan the QR / enter the URL.
4. Grant **camera permission** when prompted.

---

## Using the app

1. **Classes** → `+ New` to create a class. (Long-press a class to delete.)
2. Open a class → **Enroll student**: capture 1–3 front-camera photos. The largest detected
   face in each is embedded; the embeddings are averaged and saved with the name + photo.
3. **Take attendance** → choose a mode:
   - **Kiosk** (built first): students face the camera one at a time; recognized students are
     auto-marked **present** with an on-screen "Checked in ✓".
   - **Class scan:** take one wide photo; every detected face is matched at once.
4. **Results:** present/absent counts, tap any student to flip their status (manual override),
   and **Export CSV** (shared via the OS share sheet).

---

## Recognition modes

| | Model installed (`onnx`) | No model (`mock` / **DEMO**) |
|---|---|---|
| Embeddings | Real, from your ONNX model | Deterministic pseudo-vectors |
| Recognition | Real face matching | **Simulated** (round-robin over enrolled students) |
| Purpose | Production | Click through the full flow before adding a model |

DEMO mode exists so the **entire pipeline** (capture → match → SQLite → results → CSV) is
demonstrable end-to-end without a model. It is loudly labelled "DEMO MODE" in the UI.
**Never use DEMO mode for real attendance** — it does not actually recognize anyone.

---

## Kiosk vs. Class-scan: accuracy & limitations

**Kiosk mode (recommended for accuracy)**
- One large, well-lit, front-facing face at a time → best crop quality and highest match confidence.
- Natural throughput limiter (one person per ~3.5 s cooldown, configurable).
- Per-person feedback means mistakes are caught immediately.
- Downside: slower for large classes; requires students to queue.

**Class-scan mode (recommended for speed)**
- One photo of the whole room → fast, but every face is smaller, often angled, partially
  occluded, or motion-blurred. Expect **more false negatives** (missed students stay "absent")
  and occasional **false positives** (look-alikes, especially siblings/twins).
- Accuracy drops with distance, poor lighting, crowding, and wide-angle lens distortion.
- Always review results and use the manual override before saving.

**General limitations**
- Recognition quality is bounded by your model, enrollment photo quality, and the threshold.
- Tune `MATCH_THRESHOLD` (`src/constants/index.ts`): higher = fewer false positives / more
  false negatives; lower = the reverse. 0.6 is a starting point, not a guarantee.
- Demographic bias is well-documented in face recognition; validate on **your** population.
- This is **not** a liveness/anti-spoofing system — a photo of a face can be matched. Do not
  rely on it where impersonation matters.

---

## Implementing real recognition

Two pieces are intentionally left as clearly-marked `TODO`s:

1. **`preprocess()` in `src/model/faceEmbedder.ts`** — there is no JPEG decoder in JS on RN.
   Decode the photo, crop to the face bounds, resize to 112×112, normalize (most MobileFaceNet
   exports expect `(px/255 - 0.5)/0.5`), and pack into an `[1,3,112,112]` Float32 tensor.
   Confirm channel order (RGB/BGR) and layout (NCHW/NHWC) for **your** model.
2. **Live Kiosk capture (`onnx` path) in `src/screens/KioskScreen.tsx`** — the wrapped
   `<FaceCamera>` owns its camera `outputs`, so it can't also expose a photo output. For real
   Kiosk recognition, switch to the base `<Camera>` with a `useFaceDetector()` + `useFrameOutput()`
   frame processor and feed the frame pixels to `faceEmbedder.embed()`. (Class-scan and Enroll
   already capture real photos via `usePhotoOutput()`.)

---

## Project structure

```
src/
  constants/        threshold, embedding size, model filename, kiosk tuning
  types/            shared domain types (+ asset module declarations)
  utils/
    cosineSimilarity.ts   cosineSimilarity / l2Normalize / averageEmbeddings
    csv.ts                attendance → CSV
    __tests__/            unit tests
  db/database.ts    expo-sqlite schema + typed repository (classes/students/sessions/attendance)
  media/photoStore.ts   save/delete reference photos (expo-file-system File API)
  model/
    faceEmbedder.ts  ONNX session load (stubbed) + DEMO embeddings
    matcher.ts       bestMatch() over enrolled embeddings
    faceUtils.ts     largestFace()
  components/ui.tsx  Screen / Card / Button / EmptyState
  navigation/       native-stack navigator + route types
  screens/          Classes, ClassForm, ClassDetail, EnrollStudent,
                    AttendanceMode, Kiosk, ClassScan, SessionResults
assets/models/      ← drop your .onnx here (git-ignored)
```

## Configuration constants (`src/constants/index.ts`)

| Constant | Default | Meaning |
|---|---|---|
| `MATCH_THRESHOLD` | `0.6` | Min cosine similarity to count as a match |
| `EMBEDDING_SIZE` | `128` | Must equal your model's output dim |
| `MODEL_INPUT_SIZE` | `112` | Face-crop size fed to the model |
| `MODEL_FILENAME` | `mobilefacenet.onnx` | File in `assets/models/` |
| `MAX_ENROLL_PHOTOS` | `3` | Photos averaged per student |
| `KIOSK_MIN_FACE_WIDTH_RATIO` | `0.18` | Min face size to trigger a kiosk check-in |
| `KIOSK_COOLDOWN_MS` | `3500` | Gap between kiosk check-ins |

## Testing

```bash
npm test          # jest (cosineSimilarity / l2Normalize / averageEmbeddings)
npm run typecheck # tsc --noEmit
```

---

## Privacy, legal & ethical duties

**A face template is biometric data.** Building this for students — frequently minors —
puts you squarely inside some of the strictest privacy regimes. This section is engineering
guidance, **not legal advice**; consult your institution's counsel/DPO before deployment.

- **FERPA (US education records):** attendance tied to identifiable students is an education
  record. Restrict access, retain only as long as needed, and honor parental/eligible-student
  inspection rights. Biometric capture of minors generally needs **school and/or parental consent**.
- **BIPA (Illinois) and similar state laws (TX, WA, …):** require **written, informed consent
  *before* collecting** face geometry, a published retention/destruction schedule, and a ban on
  selling/profiting from biometric data. BIPA carries a **private right of action** with
  statutory damages per violation — non-compliance is expensive. Some jurisdictions/districts
  **prohibit** facial recognition on students outright; check local law and school-board policy.
- **GDPR / UK GDPR (EU/UK):** face templates are **special-category data** (Art. 9). You need a
  lawful basis *and* an Art. 9 condition (usually **explicit consent**, which is hard to make
  "freely given" in a school power dynamic), a **DPIA**, data-minimization, and respect for data-subject
  rights. Children get heightened protection.

**Practical guardrails this app already follows — keep them:**
- **On-device only.** No network calls; embeddings and photos stay in the app sandbox. Don't add
  cloud sync/telemetry without a full legal review.
- **Store templates, not just photos, locally**, and provide deletion: removing a student deletes
  their row **and** reference photo (`deleteStudent` + `deleteStudentPhoto`).

**Before any real use, you should additionally:**
- Obtain and **record explicit, informed consent** (parental for minors) and offer a
  **non-biometric alternative** (e.g. manual roll-call) for those who decline.
- Publish a **retention & destruction policy** and implement automatic deletion.
- Consider **encrypting** the SQLite DB / photo store and adding device-level auth (e.g.
  SQLCipher, `expo-local-authentication`).
- Run a **DPIA** and validate accuracy/bias on your actual student population.

> If you can't meet these obligations, prefer the manual-override workflow (enroll nobody;
> use the app purely as a roster + manual present/absent tool) or don't deploy.
