import * as T from 'three'
import { ground } from './plan'

// Follow the slope locally without refreshing the landscape's cached shadow map.
export function footShadows(parent: T.Group, count: number) {
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 offset;
        void main(){
          offset=position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 offset;
        void main(){
          gl_FragColor=vec4(.025,.018,.035,.52*(1.-smoothstep(0.,1.,length(offset))));
        }`,
    }),
    count,
  )
  shadows.frustumCulled = false
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(shadows)
  const matrix = new T.Matrix4()
  return (index: number, p: T.Vector3, radius: number) => {
    const { x, y, z } = p
    const dx = (ground(x + radius, z) - ground(x - radius, z)) * 0.5
    const dz = (ground(x, z + radius) - ground(x, z - radius)) * 0.5
    matrix.set(radius, 0, 0, x, dx, 1, dz, y + 0.009, 0, 0, radius, z, 0, 0, 0, 1)
    shadows.setMatrixAt(index, matrix)
    if (index === count - 1) shadows.instanceMatrix.needsUpdate = true
  }
}
