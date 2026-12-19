// A wave moves across the world in +X, with local turbulence and lulls.
export const breeze = `
float breezeAt(vec2 site,float seconds) {
  float travel=dot(site,vec2(.73,.34))-seconds*1.53;
  float gust=.5+.5*sin(dot(site,vec2(.23,-.16))-seconds*.68);
  return .25+(.41+.52*gust)*sin(travel+.58*sin(.61*travel+site.y*.21))
     +.18*sin(travel*2.23-site.y*.82);
}
`

// Same wave as breezeAt, sampled once per root on the CPU for interaction.
export function windAt(x: number, z: number, seconds: number) {
  const travel = x * 0.73 + z * 0.34 - seconds * 1.53
  const gust = 0.5 + 0.5 * Math.sin(x * 0.23 - z * 0.16 - seconds * 0.68)
  return (
    0.25 +
    (0.41 + 0.52 * gust) * Math.sin(travel + 0.58 * Math.sin(0.61 * travel + z * 0.21)) +
    0.18 * Math.sin(travel * 2.23 - z * 0.82)
  )
}

// Stems and their leaf nodes share an axis. Reduce tilt near the base,
// keeping both the root (0) and the socket (1) fixed.
export const flowerBend = `
#ifdef USE_INSTANCING
vec3 curveAxis(vec3 p) {
  float t=clamp(p.y,0.,1.);
  vec3 lean=vec3(instanceMatrix[1].x,0.,instanceMatrix[1].z);
  vec3 x=instanceMatrix[0].xyz, z=instanceMatrix[2].xyz;
  vec2 local=vec2(dot(lean,x),dot(lean,z))/max(vec2(.000001),vec2(dot(x,x),dot(z,z)));
  p.xz-=.68*t*(1.-t)*local;
  return p;
}
#endif
`
