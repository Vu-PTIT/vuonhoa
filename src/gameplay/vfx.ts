import * as T from 'three'

const MAX_PETALS = 160
const MAX_DROPS = 220
const MAX_GRANULES = 100
const MAX_MOTES = 200
const MAX_RINGS = 18

const _m = new T.Matrix4()
const _p = new T.Vector3()
const _q = new T.Quaternion()
const _e = new T.Euler()
const _s = new T.Vector3()
const _v = new T.Vector3()
const _up = new T.Vector3(0, 1, 0)
const _c = new T.Color()
const _cream = new T.Color('#fff5d4')
const _zero = new T.Matrix4().makeScale(0, 0, 0)

function rand(a: number, b: number) {
  return a + Math.random() * (b - a)
}

function buildPetalGeo() {
  const g = new T.PlaneGeometry(1, 1.35, 4, 5)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const t = T.MathUtils.clamp((y + 0.675) / 1.35, 0, 1)
    // Sculpt teardrop petal outline with gentle botanical cup and curled tip
    const width = Math.sin(Math.pow(t, 0.72) * Math.PI)
    const cup = (1 - 4 * x * x) * 0.14 + Math.sin(t * Math.PI) * 0.16 - Math.pow(t, 2.4) * 0.18
    pos.setXYZ(i, x * (0.28 + 0.92 * width), y, cup)
  }
  g.computeVertexNormals()
  return g
}

function buildDropGeo() {
  const pts: T.Vector2[] = []
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    // Teardrop profile: rounded bottom (t=0), tapered tail at top (t=1)
    const r = Math.sin(Math.pow(t, 0.62) * Math.PI) * (1 - 0.35 * t)
    pts.push(new T.Vector2(Math.max(0.001, r * 0.55), (t - 0.45) * 1.9))
  }
  return new T.LatheGeometry(pts, 10)
}

interface Petal {
  active: boolean
  age: number
  life: number
  px: number
  py: number
  pz: number
  vx: number
  vy: number
  vz: number
  rx: number
  ry: number
  rz: number
  vrx: number
  vry: number
  vrz: number
  scale: number
  swayPhase: number
  swayAmp: number
  floorY: number
}

interface Drop {
  active: boolean
  age: number
  life: number
  px: number
  py: number
  pz: number
  vx: number
  vy: number
  vz: number
  scale: number
  floorY: number
  bounced: boolean
}

interface Granule {
  active: boolean
  age: number
  life: number
  px: number
  py: number
  pz: number
  vx: number
  vy: number
  vz: number
  rx: number
  ry: number
  vrx: number
  vry: number
  scale: number
  floorY: number
  bounced: boolean
}

interface Mote {
  active: boolean
  age: number
  life: number
  ox: number
  oy: number
  oz: number
  px: number
  py: number
  pz: number
  vx: number
  vy: number
  vz: number
  scale: number
  spiralR: number
  spiralSpeed: number
  spiralAngle: number
  riseSpeed: number
}

interface RingFX {
  mesh: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
  active: boolean
  age: number
  delay: number
  life: number
  r0: number
  r1: number
  maxOpacity: number
  rise: number
  baseY: number
}

export class GardenVFX {
  private petalsMesh: T.InstancedMesh
  private dropsMesh: T.InstancedMesh
  private granulesMesh: T.InstancedMesh
  private motesMesh: T.InstancedMesh
  private petals: Petal[] = []
  private drops: Drop[] = []
  private granules: Granule[] = []
  private motes: Mote[] = []
  private rings: RingFX[] = []
  private petalCursor = 0
  private dropCursor = 0
  private granuleCursor = 0
  private moteCursor = 0
  private ringCursor = 0
  private lastTime = 0

  constructor(scene: T.Scene) {
    const root = new T.Group()
    root.name = 'garden-vfx'
    scene.add(root)

    // 1. Curved 3D petals for harvesting
    const petalMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.44,
      metalness: 0.02,
      side: T.DoubleSide,
    })
    this.petalsMesh = new T.InstancedMesh(buildPetalGeo(), petalMat, MAX_PETALS)
    this.petalsMesh.frustumCulled = false
    this.petalsMesh.castShadow = false
    this.petalsMesh.receiveShadow = false
    root.add(this.petalsMesh)
    for (let i = 0; i < MAX_PETALS; i++) {
      this.petalsMesh.setMatrixAt(i, _zero)
      this.petalsMesh.setColorAt(i, _c.set(0xffffff))
      this.petals.push({
        active: false,
        age: 0,
        life: 1,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 0.05,
        swayPhase: 0,
        swayAmp: 0,
        floorY: 0,
      })
    }

    // 2. Crystal-blue 3D water droplets for watering & well splash
    const dropMat = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0x1e88cc,
      emissiveIntensity: 0.42,
      roughness: 0.08,
      metalness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.9,
    })
    this.dropsMesh = new T.InstancedMesh(buildDropGeo(), dropMat, MAX_DROPS)
    this.dropsMesh.frustumCulled = false
    root.add(this.dropsMesh)
    for (let i = 0; i < MAX_DROPS; i++) {
      this.dropsMesh.setMatrixAt(i, _zero)
      this.dropsMesh.setColorAt(i, _c.set(0x6fd4ff))
      this.drops.push({
        active: false,
        age: 0,
        life: 1,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0.03,
        floorY: 0,
        bounced: false,
      })
    }

    // 3. Organic golden-brown fertilizer granules
    const granuleMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
    })
    this.granulesMesh = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), granuleMat, MAX_GRANULES)
    this.granulesMesh.frustumCulled = false
    root.add(this.granulesMesh)
    for (let i = 0; i < MAX_GRANULES; i++) {
      this.granulesMesh.setMatrixAt(i, _zero)
      this.granulesMesh.setColorAt(i, _c.set(0xb87e34))
      this.granules.push({
        active: false,
        age: 0,
        life: 1,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 0,
        vry: 0,
        scale: 0.025,
        floorY: 0,
        bounced: false,
      })
    }

    // 4. Luminous motes (snip flashes, aqua mist sparkles, Frieren emerald-gold life motes)
    const moteMat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
    this.motesMesh = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), moteMat, MAX_MOTES)
    this.motesMesh.frustumCulled = false
    root.add(this.motesMesh)
    for (let i = 0; i < MAX_MOTES; i++) {
      this.motesMesh.setMatrixAt(i, _zero)
      this.motesMesh.setColorAt(i, _c.set(0xfff4c2))
      this.motes.push({
        active: false,
        age: 0,
        life: 1,
        ox: 0,
        oy: 0,
        oz: 0,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0.02,
        spiralR: 0,
        spiralSpeed: 0,
        spiralAngle: 0,
        riseSpeed: 0,
      })
    }

    // 5. Expanding translucent 3D rings (snip flash, blue water splash ripples, emerald-gold bloom aura)
    const ringGeo = new T.RingGeometry(0.76, 1.0, 36)
    for (let i = 0; i < MAX_RINGS; i++) {
      const mat = new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: T.DoubleSide,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
      const mesh = new T.Mesh(ringGeo, mat)
      mesh.visible = false
      mesh.frustumCulled = false
      root.add(mesh)
      this.rings.push({
        mesh,
        active: false,
        age: 0,
        delay: 0,
        life: 0.5,
        r0: 0.1,
        r1: 1,
        maxOpacity: 0.8,
        rise: 0,
        baseY: 0,
      })
    }
  }

  private spawnRing(
    x: number,
    y: number,
    z: number,
    colorHex: string | number,
    r0: number,
    r1: number,
    life: number,
    delay = 0,
    maxOpacity = 0.82,
    rx = -Math.PI / 2,
    ry = 0,
    rz = 0,
    rise = 0,
    normalBlend = false,
  ) {
    const r = this.rings[this.ringCursor++ % MAX_RINGS]
    r.active = true
    r.age = 0
    r.delay = delay
    r.life = life
    r.r0 = r0
    r.r1 = r1
    r.maxOpacity = maxOpacity
    r.rise = rise
    r.baseY = y
    r.mesh.position.set(x, y, z)
    r.mesh.rotation.set(rx, ry, rz)
    r.mesh.scale.setScalar(r0)
    r.mesh.material.color.set(colorHex)
    r.mesh.material.blending = normalBlend ? T.NormalBlending : T.AdditiveBlending
    r.mesh.material.opacity = 0
    r.mesh.visible = false
  }

  private spawnMote(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: string | number,
    scale: number,
    life: number,
    spiralR = 0,
    spiralSpeed = 0,
    spiralAngle = 0,
    riseSpeed = 0,
  ) {
    const idx = this.moteCursor++ % MAX_MOTES
    const m = this.motes[idx]
    m.active = true
    m.age = 0
    m.life = life
    m.ox = x
    m.oy = y
    m.oz = z
    m.px = x
    m.py = y
    m.pz = z
    m.vx = vx
    m.vy = vy
    m.vz = vz
    m.scale = scale
    m.spiralR = spiralR
    m.spiralSpeed = spiralSpeed
    m.spiralAngle = spiralAngle
    m.riseSpeed = riseSpeed
    this.motesMesh.setColorAt(idx, _c.set(colorHex))
    if (this.motesMesh.instanceColor) this.motesMesh.instanceColor.needsUpdate = true
  }

  /** 1. Cut / Harvest VFX: species-colored fluttering 3D petals + crisp gold-white snip flash */
  cut(pos: T.Vector3, height: number, primaryHex: string, secondaryHex: string) {
    const cy = pos.y + Math.max(0.28, height * 0.72)
    // Crisp warm-white & gold snip flash rings at cut height
    this.spawnRing(pos.x, cy, pos.z, '#fff8d6', 0.08, 0.72, 0.36, 0, 0.92, -Math.PI / 2)
    this.spawnRing(pos.x, cy, pos.z, '#ffe184', 0.05, 0.56, 0.3, 0.03, 0.78, -Math.PI / 2 + 0.55, rand(0, 3.14))

    // 36 fluttering 3D curved petals tinted to the harvested species
    for (let i = 0; i < 36; i++) {
      const idx = this.petalCursor++ % MAX_PETALS
      const pt = this.petals[idx]
      const a = (i / 36) * Math.PI * 2 + rand(-0.22, 0.22)
      const spd = rand(0.65, 1.85)
      pt.active = true
      pt.age = 0
      pt.life = rand(1.15, 1.8)
      pt.px = pos.x + Math.cos(a) * rand(0.04, 0.24)
      pt.py = cy + rand(-0.1, 0.18)
      pt.pz = pos.z + Math.sin(a) * rand(0.04, 0.24)
      pt.vx = Math.cos(a) * spd
      pt.vy = rand(0.75, 1.95)
      pt.vz = Math.sin(a) * spd
      pt.rx = rand(0, 6.28)
      pt.ry = rand(0, 6.28)
      pt.rz = rand(0, 6.28)
      pt.vrx = rand(-6.5, 6.5)
      pt.vry = rand(-5.5, 5.5)
      pt.vrz = rand(-6.5, 6.5)
      pt.scale = rand(0.055, 0.11)
      pt.swayPhase = rand(0, 6.28)
      pt.swayAmp = rand(0.35, 0.85)
      pt.floorY = pos.y + 0.03

      const pick = i % 5
      if (pick < 2) _c.set(primaryHex)
      else if (pick < 4) _c.set(secondaryHex)
      else _c.set(primaryHex).lerp(_cream, 0.48)
      this.petalsMesh.setColorAt(idx, _c)
    }
    if (this.petalsMesh.instanceColor) this.petalsMesh.instanceColor.needsUpdate = true

    // 16 bright gold/white snip glints
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2)
      const spd = rand(0.5, 1.5)
      this.spawnMote(
        pos.x + Math.cos(a) * 0.08,
        cy,
        pos.z + Math.sin(a) * 0.08,
        Math.cos(a) * spd,
        rand(0.4, 1.35),
        Math.sin(a) * spd,
        i % 2 ? '#fff9d8' : '#ffd86b',
        rand(0.018, 0.036),
        rand(0.35, 0.72),
      )
    }
  }

  /** 2. Water VFX: glistening crystal-blue droplet shower + expanding blue splash rings + aqua mist */
  water(pos: T.Vector3, height: number) {
    const topY = pos.y + Math.max(0.95, height + 0.65)
    // 3 staggered translucent crystal-blue splash rings on the ground
    this.spawnRing(pos.x, pos.y + 0.045, pos.z, '#38b8ff', 0.12, 1.05, 0.68, 0.08, 0.78, -Math.PI / 2, 0, 0, 0, true)
    this.spawnRing(pos.x, pos.y + 0.055, pos.z, '#7de0ff', 0.1, 1.28, 0.78, 0.22, 0.66, -Math.PI / 2, 0, 0, 0, true)
    this.spawnRing(pos.x, pos.y + 0.065, pos.z, '#ccf4ff', 0.08, 1.46, 0.85, 0.38, 0.52, -Math.PI / 2, 0, 0, 0, true)

    // 68 crystal-blue 3D water droplets arcing down onto the bed
    const waterColors = ['#2aa8ff', '#48c6ff', '#8be4ff', '#d0f7ff']
    for (let i = 0; i < 68; i++) {
      const idx = this.dropCursor++ % MAX_DROPS
      const d = this.drops[idx]
      const a = rand(0, Math.PI * 2)
      const r = rand(0.05, 0.58)
      d.active = true
      d.age = -rand(0, 0.28) // staggered shower stream
      d.life = rand(0.65, 1.05)
      d.px = pos.x + Math.cos(a) * r * 0.65
      d.py = topY + rand(-0.12, 0.35)
      d.pz = pos.z + Math.sin(a) * r * 0.65
      d.vx = Math.cos(a) * rand(0.35, 1.05)
      d.vy = rand(-0.3, 0.55)
      d.vz = Math.sin(a) * rand(0.35, 1.05)
      d.scale = rand(0.024, 0.046)
      d.floorY = pos.y + 0.03
      d.bounced = false
      this.dropsMesh.setColorAt(idx, _c.set(waterColors[i % waterColors.length]))
    }
    if (this.dropsMesh.instanceColor) this.dropsMesh.instanceColor.needsUpdate = true

    // 26 cool aqua mist sparkles lifting off the foliage
    for (let i = 0; i < 26; i++) {
      const a = rand(0, Math.PI * 2)
      const r = rand(0.12, 0.68)
      this.spawnMote(
        pos.x + Math.cos(a) * r,
        pos.y + rand(0.12, Math.max(0.45, height)),
        pos.z + Math.sin(a) * r,
        Math.cos(a) * rand(0.08, 0.28),
        rand(0.45, 1.05),
        Math.sin(a) * rand(0.08, 0.28),
        i % 2 ? '#7ce6ff' : '#d6f9ff',
        rand(0.018, 0.035),
        rand(0.75, 1.35),
      )
    }
  }

  /** 3. Feed / Fertilize VFX: organic granules + Frieren emerald-gold bloom aura & spiraling motes */
  feed(pos: T.Vector3, height: number) {
    // Expanding Frieren emerald & gold ground aura rings + ascending halo ring
    this.spawnRing(pos.x, pos.y + 0.05, pos.z, '#4af096', 0.14, 1.42, 0.85, 0.04, 0.88, -Math.PI / 2)
    this.spawnRing(pos.x, pos.y + 0.07, pos.z, '#ffdc5e', 0.1, 1.12, 0.72, 0.12, 0.85, -Math.PI / 2)
    this.spawnRing(
      pos.x,
      pos.y + 0.16,
      pos.z,
      '#9effc2',
      0.34,
      0.78,
      0.95,
      0.08,
      0.7,
      -Math.PI / 2,
      0,
      0,
      Math.max(0.85, height * 1.15),
    )

    // 44 tumbling organic golden-brown fertilizer granules showering onto the soil
    const granColors = ['#8c5b26', '#ad7634', '#c99344', '#6e471e']
    for (let i = 0; i < 44; i++) {
      const idx = this.granuleCursor++ % MAX_GRANULES
      const g = this.granules[idx]
      const a = rand(0, Math.PI * 2)
      const r = rand(0.06, 0.48)
      g.active = true
      g.age = -rand(0, 0.16)
      g.life = rand(0.75, 1.15)
      g.px = pos.x + Math.cos(a) * r * 0.7
      g.py = pos.y + Math.max(0.75, height + 0.45) + rand(0, 0.25)
      g.pz = pos.z + Math.sin(a) * r * 0.7
      g.vx = Math.cos(a) * rand(0.25, 0.85)
      g.vy = rand(-0.2, 0.4)
      g.vz = Math.sin(a) * rand(0.25, 0.85)
      g.rx = rand(0, 6.28)
      g.ry = rand(0, 6.28)
      g.vrx = rand(-9, 9)
      g.vry = rand(-9, 9)
      g.scale = rand(0.018, 0.034)
      g.floorY = pos.y + 0.025
      g.bounced = false
      this.granulesMesh.setColorAt(idx, _c.set(granColors[i % granColors.length]))
    }
    if (this.granulesMesh.instanceColor) this.granulesMesh.instanceColor.needsUpdate = true

    // 52 Frieren-style emerald & gold life-energy motes spiraling upward around the blooming cluster
    const bloomColors = ['#4ef298', '#9affc6', '#ffe066', '#fff6b8']
    for (let i = 0; i < 52; i++) {
      const angle = (i / 52) * Math.PI * 4 + rand(-0.25, 0.25)
      const radius = rand(0.24, 0.72)
      this.spawnMote(
        pos.x,
        pos.y + rand(0.08, 0.35),
        pos.z,
        0,
        0,
        0,
        bloomColors[i % bloomColors.length],
        rand(0.022, 0.048),
        rand(0.95, 1.6),
        radius,
        (i % 2 ? 1 : -1) * rand(2.6, 4.4),
        angle,
        rand(0.85, 1.55),
      )
    }
  }

  /** 4. Well Splash VFX: crystal-blue water crown spray & sparkles rising from the stone well */
  wellSplash(pos: T.Vector3) {
    // 2 luminous splash rings on the well water surface
    this.spawnRing(pos.x, pos.y + 0.02, pos.z, '#5cd2ff', 0.14, 0.82, 0.62, 0, 0.85, -Math.PI / 2, 0, 0, 0, true)
    this.spawnRing(pos.x, pos.y + 0.04, pos.z, '#c4f5ff', 0.1, 0.92, 0.76, 0.14, 0.72, -Math.PI / 2, 0, 0, 0, true)

    // 54 crystal-blue droplets splashing upward from the well water
    const splashColors = ['#29adff', '#58ceff', '#9be9ff', '#e0faff']
    for (let i = 0; i < 54; i++) {
      const idx = this.dropCursor++ % MAX_DROPS
      const d = this.drops[idx]
      const a = rand(0, Math.PI * 2)
      const spd = rand(0.35, 1.35)
      d.active = true
      d.age = -rand(0, 0.12)
      d.life = rand(0.68, 1.05)
      d.px = pos.x + Math.cos(a) * rand(0.06, 0.28)
      d.py = pos.y + rand(0, 0.12)
      d.pz = pos.z + Math.sin(a) * rand(0.06, 0.28)
      d.vx = Math.cos(a) * spd
      d.vy = rand(1.6, 3.15)
      d.vz = Math.sin(a) * spd
      d.scale = rand(0.024, 0.044)
      d.floorY = pos.y - 0.04
      d.bounced = true
      this.dropsMesh.setColorAt(idx, _c.set(splashColors[i % splashColors.length]))
    }
    if (this.dropsMesh.instanceColor) this.dropsMesh.instanceColor.needsUpdate = true

    // 26 rising aqua-white water sparkles
    for (let i = 0; i < 26; i++) {
      const a = rand(0, Math.PI * 2)
      this.spawnMote(
        pos.x + Math.cos(a) * rand(0.08, 0.42),
        pos.y + rand(0.08, 0.35),
        pos.z + Math.sin(a) * rand(0.08, 0.42),
        Math.cos(a) * rand(0.12, 0.42),
        rand(0.7, 1.55),
        Math.sin(a) * rand(0.12, 0.42),
        i % 2 ? '#8ceeff' : '#ffffff',
        rand(0.02, 0.038),
        rand(0.65, 1.15),
      )
    }
  }

  /** Celebratory warm golden sparkle burst (for finding a flower or delivering a bouquet) */
  sparkle(pos: T.Vector3) {
    this.spawnRing(pos.x, pos.y, pos.z, '#ffe48a', 0.1, 0.85, 0.55, 0, 0.72, -Math.PI / 2)
    for (let i = 0; i < 32; i++) {
      const a = rand(0, Math.PI * 2)
      const spd = rand(0.35, 1.15)
      this.spawnMote(
        pos.x,
        pos.y,
        pos.z,
        Math.cos(a) * spd,
        rand(0.6, 1.75),
        Math.sin(a) * spd,
        i % 2 ? '#fff4be' : '#ffd25a',
        rand(0.02, 0.04),
        rand(0.75, 1.2),
      )
    }
  }

  update(nowMs: number) {
    const dt = this.lastTime ? Math.min(0.05, Math.max(0.001, (nowMs - this.lastTime) * 0.001)) : 0.016
    this.lastTime = nowMs

    let petalsDirty = false
    for (let i = 0; i < MAX_PETALS; i++) {
      const pt = this.petals[i]
      if (!pt.active) continue
      petalsDirty = true
      pt.age += dt
      if (pt.age >= pt.life) {
        pt.active = false
        this.petalsMesh.setMatrixAt(i, _zero)
        continue
      }
      const k = pt.age / pt.life
      // Soft aerodynamic drag + gentle flutter descent
      const drag = Math.exp(-2.6 * dt)
      pt.vx *= drag
      pt.vz *= drag
      pt.vy = Math.max(-0.58, pt.vy - 3.2 * dt)
      const sway = Math.sin(pt.age * 5.2 + pt.swayPhase) * pt.swayAmp
      pt.px += (pt.vx + sway * 0.45) * dt
      pt.py += pt.vy * dt
      pt.pz += (pt.vz + Math.cos(pt.age * 4.4 + pt.swayPhase) * pt.swayAmp * 0.45) * dt
      if (pt.py < pt.floorY) {
        pt.py = pt.floorY
        pt.vx *= 0.6
        pt.vz *= 0.6
        pt.vrx *= 0.6
        pt.vrz *= 0.6
      }
      pt.rx += pt.vrx * dt
      pt.ry += pt.vry * dt
      pt.rz += pt.vrz * dt
      const fade = k < 0.1 ? k / 0.1 : k > 0.72 ? (1 - k) / 0.28 : 1
      const sc = pt.scale * Math.max(0.001, fade)
      _p.set(pt.px, pt.py, pt.pz)
      _e.set(pt.rx, pt.ry, pt.rz)
      _q.setFromEuler(_e)
      _s.set(sc, sc, sc)
      _m.compose(_p, _q, _s)
      this.petalsMesh.setMatrixAt(i, _m)
    }
    if (petalsDirty) this.petalsMesh.instanceMatrix.needsUpdate = true

    let dropsDirty = false
    for (let i = 0; i < MAX_DROPS; i++) {
      const d = this.drops[i]
      if (!d.active) continue
      dropsDirty = true
      d.age += dt
      if (d.age < 0) {
        this.dropsMesh.setMatrixAt(i, _zero)
        continue
      }
      if (d.age >= d.life) {
        d.active = false
        this.dropsMesh.setMatrixAt(i, _zero)
        continue
      }
      const k = d.age / d.life
      d.vy -= 7.8 * dt
      d.px += d.vx * dt
      d.py += d.vy * dt
      d.pz += d.vz * dt
      if (d.py <= d.floorY) {
        if (!d.bounced) {
          d.bounced = true
          d.py = d.floorY
          d.vy = rand(0.75, 1.45)
          d.vx *= 0.85
          d.vz *= 0.85
          d.scale *= 0.72
        } else {
          d.active = false
          this.dropsMesh.setMatrixAt(i, _zero)
          continue
        }
      }
      const fade = k > 0.78 ? (1 - k) / 0.22 : 1
      const sc = d.scale * Math.max(0.001, fade)
      _p.set(d.px, d.py, d.pz)
      _v.set(-d.vx, -d.vy, -d.vz)
      if (_v.lengthSq() > 1e-4) _q.setFromUnitVectors(_up, _v.normalize())
      else _q.identity()
      const stretch = 1 + Math.min(0.85, Math.hypot(d.vx, d.vy, d.vz) * 0.18)
      _s.set(sc, sc * stretch, sc)
      _m.compose(_p, _q, _s)
      this.dropsMesh.setMatrixAt(i, _m)
    }
    if (dropsDirty) this.dropsMesh.instanceMatrix.needsUpdate = true

    let granDirty = false
    for (let i = 0; i < MAX_GRANULES; i++) {
      const g = this.granules[i]
      if (!g.active) continue
      granDirty = true
      g.age += dt
      if (g.age < 0) {
        this.granulesMesh.setMatrixAt(i, _zero)
        continue
      }
      if (g.age >= g.life) {
        g.active = false
        this.granulesMesh.setMatrixAt(i, _zero)
        continue
      }
      const k = g.age / g.life
      g.vy -= 8.4 * dt
      g.px += g.vx * dt
      g.py += g.vy * dt
      g.pz += g.vz * dt
      if (g.py <= g.floorY) {
        g.py = g.floorY
        if (!g.bounced) {
          g.bounced = true
          g.vy = rand(0.5, 1.05)
          g.vx *= 0.55
          g.vz *= 0.55
        } else {
          g.vy = 0
          g.vx *= 0.4
          g.vz *= 0.4
        }
      }
      g.rx += g.vrx * dt
      g.ry += g.vry * dt
      const fade = k > 0.72 ? (1 - k) / 0.28 : 1
      const sc = g.scale * Math.max(0.001, fade)
      _p.set(g.px, g.py, g.pz)
      _e.set(g.rx, g.ry, 0)
      _q.setFromEuler(_e)
      _s.set(sc, sc * 0.85, sc)
      _m.compose(_p, _q, _s)
      this.granulesMesh.setMatrixAt(i, _m)
    }
    if (granDirty) this.granulesMesh.instanceMatrix.needsUpdate = true

    let motesDirty = false
    for (let i = 0; i < MAX_MOTES; i++) {
      const mt = this.motes[i]
      if (!mt.active) continue
      motesDirty = true
      mt.age += dt
      if (mt.age >= mt.life) {
        mt.active = false
        this.motesMesh.setMatrixAt(i, _zero)
        continue
      }
      const k = mt.age / mt.life
      if (mt.spiralR > 0) {
        const ang = mt.spiralAngle + mt.age * mt.spiralSpeed
        const rad = mt.spiralR * (0.45 + 0.72 * Math.sin(k * Math.PI))
        mt.px = mt.ox + Math.cos(ang) * rad
        mt.py = mt.oy + mt.age * mt.riseSpeed
        mt.pz = mt.oz + Math.sin(ang) * rad
      } else {
        mt.vy -= 0.45 * dt
        mt.px += mt.vx * dt
        mt.py += mt.vy * dt
        mt.pz += mt.vz * dt
      }
      const pulse = 0.75 + 0.25 * Math.sin(mt.age * 16 + i)
      const fade = Math.sin(k * Math.PI)
      const sc = mt.scale * Math.max(0.001, fade * pulse)
      _p.set(mt.px, mt.py, mt.pz)
      _e.set(mt.age * 3.5, mt.age * 4.2, 0)
      _q.setFromEuler(_e)
      _s.set(sc, sc * 1.35, sc)
      _m.compose(_p, _q, _s)
      this.motesMesh.setMatrixAt(i, _m)
    }
    if (motesDirty) this.motesMesh.instanceMatrix.needsUpdate = true

    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i]
      if (!r.active) continue
      r.age += dt
      const t = r.age - r.delay
      if (t < 0) {
        r.mesh.visible = false
        continue
      }
      if (t >= r.life) {
        r.active = false
        r.mesh.visible = false
        continue
      }
      r.mesh.visible = true
      const k = t / r.life
      const ease = 1 - Math.pow(1 - k, 2.6)
      const rad = r.r0 + (r.r1 - r.r0) * ease
      r.mesh.scale.setScalar(rad)
      if (r.rise) r.mesh.position.y = r.baseY + r.rise * ease
      r.mesh.material.opacity = r.maxOpacity * Math.pow(1 - k, 1.4)
    }
  }
}
