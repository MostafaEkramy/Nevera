# NEVERA — 3D Avatar Assets Directory

This folder is designated for local 3D pharmacist avatar assets (GLB / GLTF formats).

### Default Behavior:
NEVERA comes equipped with a procedural 3D Pharmacist Avatar built with Three.js geometry, featuring:
- Studio clinical lab coat in the signature burgundy & cream palette.
- Dynamic idle breathing and head-swaying animations.
- Real-time mouth synchronization with the pharmacist's voice audio using the Web Audio API.
- Fallback avatar for systems without WebGL support.

### Adding a Custom 3D Model:
To use an external custom 3D model:
1. Place your GLB model file here: `/public/models/pharmacist-avatar.glb`.
2. The avatar component (`src/components/avatar/PharmacistAvatar.tsx`) will load and bind the model's morph targets (such as `viseme_aa`, `mouthOpen`, or jaw bone) to the live audio level.
