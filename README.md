# Three Shader Studio

A static Vite + TypeScript + Three.js WebGL studio for live-editing grass and sky shader uniforms in the browser.

## Local Development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

Useful commands:

```bash
npm test
npm run build
npm run preview
```

## Browser Bridge

The app exposes `window.shaderStudio` for Chrome DevTools or headless browser automation:

```js
window.shaderStudio.setSettings({ windStrength: 0.75, sunElevation: 12 });
window.shaderStudio.applyPreset("Sunset Field");
window.shaderStudio.resetPhysics();
window.shaderStudio.exportSettings();
```

## Vercel Deployment

This project is a static Vite app. When connecting the GitHub repo to Vercel:

- Root Directory: repository root
- Framework Preset: `Vite`
- Install Command: `npm install`
- Build Command: `npm run build`
- Output Directory: `dist`

`vercel.json` pins those build settings for the project root. No functions, database, auth, queues, or backend services are required.

## Graphics Stack

- Vite + TypeScript for local development and static production builds.
- Vanilla Three.js for direct scene, camera, renderer, shader, and loop control.
- `cannon-es` for the scoped physics preview object.
- DOM controls for the studio panel and Chrome automation.
- Three.js examples are the intended next layer for `GLTFLoader` and `EffectComposer` when GLB assets or post-processing are added.
- Blender to GLB/glTF, then glTF Transform CLI, is the intended asset pipeline once custom models are ready.
- Spector.js and stats.js are diagnostics tools to use while tuning draw calls, shaders, textures, and frame time.
