# Rulers & Ruin

**Rulers & Ruin** is a full-featured **1337–1837 grand strategy** browser game inspired by *Europa Universalis V*, presented as a tactile, sunlit **WebGPU / WebGL2 storybook tabletop diorama**.

---

## Highlights

- **1337 Old World Map**: 377 polygonal Locations (310 historical land locations + 67 navigable sea zones), 140 Provinces, 32 Areas, 9 Regions, 14 major Rivers, and 54 playable nations (settled realms, extraterritorial orders/leagues, and army-based hordes).
- **Deep Grand Strategy Simulation (Web Worker)**:
  - **Proximity & Control**: Dijkstra capital proximity over roads, rivers, terrain, and coastal maritime presence driving local Control, taxation, and levies.
  - **Dynamic Pops**: 8 social classes (Nobles, Clergy, Burghers, Peasants, Laborers, Soldiers, Tribesmen, Slaves) with food/granaries, literacy, promotion, migration, assimilation, and Black Death mortality.
  - **Markets & Trade**: 14 living regional markets, 24 goods, 25 buildings with input→output recipes, dynamic supply/demand pricing, and profitable inter-market trade routes.
  - **Government & Society**: 5 Estates with privileges and taxes, 12 bilateral Societal Value axes, Laws, Parliament agendas, and assignable Cabinet ministers.
  - **Warfare & Diplomacy**: Pop-linked Levies, Regulars, Mercenaries, tactical flank Battles (Bombardment → Engagement), Fort Sieges, Navies, Antagonism, Coalitions, interactive Peace Treaties, HRE, Catholic Church, 6 Ages, 12 Institutions, 30 Advances, and 6 Historical Situations (Black Death, Hundred Years' War, Rise of the Turks, Western Schism, Italian Wars, Reformation).
- **Cute WebGPU / WebGL2 3D Diorama**: Three.js `WebGPURenderer` (with automatic WebGL2 fallback), cel-shaded extruded coastlines with pulsing sea foam, seasonal foliage, instanced cottages/castles/windmills/cathedrals/lighthouses, hopping chibi armies, bobbing wooden fleets, battle & siege VFX, and 12 live mapmodes.
- **Google Cloud Auth, Cloud Saves & Cybersecurity**: Email/Password sign-up & login, Attach/Link Email, Google (Gmail) & Apple Sign-In, Firestore user profiles & save metadata, gzip-compressed Google Cloud Storage campaign saves, strict owner-only security rules, Firebase App Check (`ReCaptchaEnterpriseProvider`), and hardened CSP/HSTS hosting headers.

---

## Local Development

```bash
npm install
npm run dev
```

## Typecheck, Tests & Production Build

```bash
npx tsc --noEmit
npm test
npm run build
```

## Cloud Hosting, Auth & Security Setup

See [`docs/CLOUD_SECURITY_SETUP.md`](./docs/CLOUD_SECURITY_SETUP.md) for Firebase Hosting, Authentication (Email, Google, Apple), Firestore, Cloud Storage, and Google Cybersecurity / App Check setup instructions.
