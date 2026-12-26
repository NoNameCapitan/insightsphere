# Scorchline vehicle geometry and community model credits

All eight active vehicle classes now use original editable Scorchline geometry. Legacy community sources below document the replaced prototypes; their meshes/textures are no longer distributed in active vehicle atlases. They are not extracted EA / Westwood assets and are not original models from Red Alert 2, Yuri's Revenge, Tiberian Sun or Tiberium Wars.

## Current original volumetric vehicles

Tank, scout, artillery, harvester, MCV, hover vehicle, armored biped and assault gunship are original editable 3D geometry authored for Scorchline. No original EA/Westwood vehicle meshes or textures are used. Reproduction: `python scripts/build-volume-vehicles.py` (numpy/Pillow); `--preview` writes an eight-direction comparison. Model geometry has real raised bevelled armor, separate hull and turret pieces, cylindrical barrels, track belts/road wheels, raised grilles, fender bolts, construction equipment and model-space material detail. Armor above the running gear is 18% taller than the initial geometry preview; running gear retains circular wheels.

Each vehicle has 32 physically projected directions in a 1536 × 640 WebP, arranged as eight columns × four rows of 192 × 160 cells. Ground anchor is (96, 121.6); perspective is orthographic with ground Y factor 0.6. Hull and turret layers for tank/scout/artillery/hover rotate independently. Turret sprite pivot offsets (meters: scout -0.35, artillery -0.45, hover -0.30; scale 14 px/m) are projected according to hull heading before drawing, so aiming does not move the turret ring. Default aim follows the hull if null or undefined.

`AshModels.supports(type)` reports support for tank, scout, artillery, harvester, mcv, hover, mech and gunship. `ready` reaches 8 after all assets load. Surface paint masks are separate shaded narrow livery regions for faction colors; the full vehicle silhouette is never globally tinted. Combined diagnostic layers are not distributed; regenerate them with `--debug-layers`. Runtime uses independent layers where available.

## Legacy asset: Recon Tank - Update (replaced)
- Authors: Mophs; based on original Recon Tank by MNDV.ecb (2018 Eric Buisson).
- Source: https://opengameart.org/content/recon-tank-update
- Original: https://opengameart.org/content/recon-tank
- Archive: https://opengameart.org/sites/default/files/Recon_Tank.zip
- License: Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/
- Previously used for tank and scout; superseded by original geometry below. Changes: FBX mesh transformed to ground coordinates; source texture resampled; lighting, directional rendering, and separate livery markings added. In-game sprites are pre-rendered 32-facing derivatives. Original FBX source included 888 triangles; animation is not included in these atlases.

## Legacy asset: Missile Launcher Tank (replaced)
- Author: mutantleg, from their game Subpar Commander.
- Source: https://opengameart.org/content/missile-launcher-tank
- Archive: https://opengameart.org/sites/default/files/launcher_tank.zip
- License: CC0 1.0 Universal, https://creativecommons.org/publicdomain/zero/1.0/
- Previously used for artillery; superseded by original geometry below. Changes: body and launcher combined, source OBJ UV textures remapped to muted olive armor and ochre markings, sampled with restrained metal lighting; 32 facings and faction marking mask rendered. Source geometry has 348 triangles; separate flying rocket mesh was not used.

## Legacy Walker (Rigged), replaced in v6
- Author: Soleam.
- Source: https://opengameart.org/content/walker-rigged
- Archive: https://opengameart.org/sites/default/files/walker_rigged.zip
- License: Creative Commons Attribution 3.0 Unported, https://creativecommons.org/licenses/by/3.0/
- Previously used for mech; replaced by the original articulated biped in v6. Changes: COLLADA mesh (2,133 triangles) normalized to ground coordinates; original base-color texture filtered and remapped to muted olive armor with ochre yellow panels and dark joints, then sampled with lit directional rendering and subtle faction markings. Original rig and PBR maps are not distributed in sprite atlas.

## Legacy Simple helicopter, replaced in v6
- Author: whitaker.
- Source: https://opengameart.org/content/simple-helicopter
- Archive: https://opengameart.org/sites/default/files/Helicopter.zip
- License: CC0 1.0 Universal, https://creativecommons.org/publicdomain/zero/1.0/
- Previously used for gunship; replaced by the original armored assault helicopter in v6. Changes: older ASCII FBX6 mesh decoded with original normals/UV texture; blue and white paint remapped to olive armor, dark cockpit glass and charcoal rotor blades with ochre warning panels; new original geometric weapon pods and pylon added; lighting and 32 facings rendered; source model has 934 triangles, modified model has 970. Animated rotor sweep is drawn by the game.

## Reproduction

`dist/model-atlas.js` is the standalone asset loader/renderer. Atlases are 8 columns × 4 rows, with 192 × 160 pixels per frame. Frame 0 faces right, then turns in ground coordinates with Y compressed to 0.6 at projection. All sprites use ground anchor (96, 121.6). `*-mark.webp` contains only narrow surface paint areas; it is recolored to faction palettes without tinting the full silhouette.

Fetch and unpack the four archives above into a source directory using subdirectories `recon/Recon_Tank`, `launcher_tank`, `walker_rigged`, `Helicopter`. Install a temporary copy of `three` (tested 0.185). Use `scripts/extract-model-meshes.mjs <source-directory> <path-to-three-module-root>` to create `recon.json`, then run `python scripts/render-models.py <source-directory>` (numpy and Pillow required). `--preview` produces an eight-facing comparison contact sheet. Original source archives are not required at runtime.

EA's own modding policy is separate: https://www.ea.com/games/command-and-conquer/news/modding-faq . These downloaded community models do not rely on that policy for redistribution.

Material correction: independent armor albedo and specular response prevent source white patches from appearing emissive. Panel markings are placed in model coordinates and retain consistent lighting across all 32 facings.

Production packaging keeps only body/turret layers for armed original vehicles and whole sprites for MCV/harvester. `python scripts/build-volume-vehicles.py --debug-layers` additionally exports combined and empty diagnostic layers; `--preview` writes a comparison to Scorchline_QA_DIR or the system temporary directory.

Faction paint is stored as cropped per-frame overlays. Runtime recreates shaded surface colors while preserving the original alpha; the v6 three palettes use about 5.74 MiB of cropped RGBA pixels, without duplicating whole directional atlases.


## v5 vehicle material and geometry pass

Original tank, scout, artillery, harvester, MCV and hover sprites now use `.webp` files. Meshes gain layered applique side armor, turret cheek plates, recessed latches and rear stowage. Surfaces have model-space pigment variation, dust, tiny chips and a restrained reflected rim. Rasterization uses 2× supersampling before export at the established 192×160 frame size. Dynamic turret recoil moves the turret layer independently of hull ground contact. The generator is original code; no external image or model input is used for these six classes.

## v6 geometry and motion update

Original vehicle generator is import-safe. `Mesh` and `render` can be imported without triggering a production bake. Tank/artillery gain attached applique plates and side turret armor; scout has new armor panels/stowage; industrial chassis add fender ribs, bolts and equipment; hover has vents and a plasma capacitor. The original biped includes visibly jointed legs, recoil weapon housing, shoulder missile pods, reactor/back cooling and two independently baked opposing leg strides. The original attack gunship includes a tapered armored fuselage, sloped canopy, twin turbine pods, real weapon pylons/launcher tubes and gun mount. Main/tail rotor graphics are rendered at the projected model-space mast positions.

Motion API: `draw(ctx,type,team,faction,angle,t,aimAngle,recoil,moving)`; existing arguments remain compatible. Optional ninth `moving` is boolean or a speed factor; it enables running-gear spokes/tread glints and alternating 3D biped stride. Rotor motion and small hover suspension movement use time. All runtime base sprites and narrow paint masks are high-quality alpha WebP. Color masks are cropped to each directional frame before allocation to retain the existing mobile memory bound; no full colored atlas copies are retained.


## v8 sculpted armor update

All vehicle art remains original procedural geometry. The tracked combat chassis now uses a true sloping glacis; the battle tank has an eight-sided low angular turret, open muzzle bore, reactive cheek tiles, smoke dischargers, protected optics, a cupola machine gun, segmented side skirts and rear exhausts. The six-wheel scout uses sloping armored hull panels. Industrial machines gain cab lights, access steps and equipment rails; the hover vehicle gains turbine housings and side vents; the biped gains exposed actuators and layered shoulder armor; the gunship gains canopy spars, vents and a chin sensor. Muted olive camouflage, cool steel and ambient occlusion are applied coherently in model coordinates. The generator keeps 32 facings, 192×160 frames, original pivots and separate body/turret layers. Directional baking uses four worker processes without changing the runtime dependency footprint.

## 12.2 Bastion articulation

The existing original Bastion geometry is now baked into 64 facings with separate hull, turret and gun-tube layers. `scripts/build-bastion-live.py` reproduces these atlases from the editable geometry in `scripts/build-volume-vehicles.py`. The runtime turret uses an accelerated angular servo; recoil retracts only the tube. Other vehicle classes retain their existing 32-facing assets. No proprietary C&C models are used.

## 12.3 field equipment

Original editable geometry adds stowed equipment, tow gear, spare links, hydraulics, vents, optics and protected sensor fittings. Eight vehicle atlases and the 64-facing Bastion hull were regenerated from the same original models; faction markings and separate turret layers are retained. Infantry gained respirators, radio equipment, rocket controls and engineer tools through its existing pose generator.
