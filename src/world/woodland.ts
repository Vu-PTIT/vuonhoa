import * as T from 'three'
import { ground } from './plan'
import { TAU, V } from './shapes'

// Soft, overlapping crowns beyond the walking boundary. Build a single
// irregular silhouette of leaf clusters for all the distant trees.
export function woodland(root: T.Group, uniforms: Record<string, T.IUniform>, common: string) {
  let state = 783
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const p: number[] = [],
    tone: number[] = [],
    idx: number[] = []
  for (let tier = 0; tier < 8; tier++) {
    const phase = tier * 2.4
    const reach = 0.22 * (1 - tier / 8)
    const y = 0.44 + 0.052 * tier
    const x = Math.cos(phase) * reach,
      z = Math.sin(phase) * reach
    const radius = 0.16 + 0.085 * random()
    const start = p.length / 3
    for (let i = 0; i <= 4; i++) {
      const arc = (i * Math.PI) / 4
      for (let j = 0; j < 8; j++) {
        const a = (TAU * j) / 8 + phase
        const r = radius * Math.sin(arc) * (0.78 + random() * 0.42)
        const h = Math.cos(arc) * radius + (random() - 0.5) * r * 0.53
        p.push(x + r * Math.cos(a), y + h, z + r * Math.sin(a))
        tone.push(0.6 + h + random() * 0.22)
        if (i > 0) {
          const u = start + 8 * i + j,
            v = start + 8 * i + ((j + 1) % 8)
          if (i > 1) idx.push(u - 8, v - 8, u)
          if (i < 4) idx.push(u, v - 8, v)
        }
      }
    }
  }
  const stem = p.length / 3
  for (let j = 0; j < 5; j++) {
    const a = (TAU * j) / 5
    p.push(
      0.047 * Math.cos(a),
      -0.08,
      0.047 * Math.sin(a),
      0.019 * Math.cos(a),
      0.77,
      0.019 * Math.sin(a),
    )
    tone.push(0.04, 0.11)
    const u = stem + j * 2,
      v = stem + ((j + 1) % 5) * 2
    idx.push(u, u + 1, v, v, u + 1, v + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('needle', new T.Float32BufferAttribute(tone, 1))
  g.setIndex(idx)
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader:
      common +
      `
    attribute float needle;
    varying vec3 color, coord;
    void main(){
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      coord=p;
      float m=n(instanceMatrix[3].xz*.15);
      float value=needle*.48+position.y*.42+.22*m;
      vec3 c=mix(vec3(.018,.056,.053),vec3(.119,.173,.096),value);
      c+=vec3(.099,.052,.008)*smoothstep(.54,.81,m);
      float fog=.38*(1.-smoothstep(1.,10.,p.y))+.48*smoothstep(18.,65.,distance(p,cameraPosition));
      color=tint(mix(c,vec3(.386,.496,.528),min(.87,fog)));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:
      common +
      `
      varying vec3 color, coord;
      void main(){
        vec2 uv=coord.xz+coord.y*vec2(.57,.79);
        float tuft=.63*n(uv*2.6)+.37*n(uv*8.2);
        if(tuft<.23)discard;
        gl_FragColor=vec4(color*(.91+.17*tuft),1.);
      }`,
  })
  const tree = new T.Object3D()
  for (let sector = 0; sector < 12; sector++) {
    const mesh = new T.InstancedMesh(g, mat, 72)
    for (let i = 0; i < mesh.count; i++) {
      const a = ((sector + random()) * TAU) / 12
      const r = 45.6 + random() * 7.8
      const x = r * Math.sin(a),
        z = -10 - r * Math.cos(a)
      const h = 4.65 + 1.4 * Math.sin(6 * a) + 1.11 * Math.cos(17 * a) + random() * 4.6
      tree.position.set(x, ground(x, z) - 0.93, z)
      tree.rotation.set(0.06 * (random() - 0.5), random() * TAU, 0.085 * (random() - 0.5))
      tree.scale.copy(V(h * (0.83 + random() * 0.48), h, h))
      tree.updateMatrix()
      mesh.setMatrixAt(i, tree.matrix)
    }
    root.add(mesh)
  }
}
