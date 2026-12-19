// Reuse the directional light's packed depth for custom meadow materials and
// aerial perspective. Distances, including fog falloff, are in world metres.
export const atmosphere = `
#include <packing>
uniform vec3 sunAxis;
uniform float phase;
uniform mat4 lightMatrix;
uniform sampler2D sunDepth;
uniform int mistSamples;
uniform sampler2D leafShade;

float shadeAt(vec3 q) {
  float blocker=unpackRGBAToDepth(textureLod(sunDepth,q.xy,0.));
  return smoothstep(.0012,.0042,q.z-blocker);
}
float shadowCoverage(vec3 q) {
  return 1.-smoothstep(.446,.498,max(abs(q.x-.5),abs(q.y-.5)));
}

vec3 lightGarden(vec3 c, vec3 wp,float seed) {
  vec3 eye=world[3].xyz;
  vec3 dir=normalize(wp-eye);
  float d=distance(wp,eye);
  float facing=max(0.,dot(dir,sunAxis));
  float lowSun=phase==1.?1.:0.;
  vec3 amber=mix(vec3(1.,.84,.56),vec3(1.,.53,.23),lowSun);
  float wall=length(wp.xz-vec2(0.,3.82));
  float interior=(1.-smoothstep(4.48,4.95,wall))*(1.-smoothstep(3.38,4.3,wp.y));
  float outside=(1.-interior)*(focus>0.?smoothstep(2.,5.5,d):1.);
  vec2 plot=(wp.xz+vec2(32.,40.))/64.;
  vec3 field=texture2D(shelter,clamp(plot,0.,1.)).rgb;
  float above=wp.y-(field.b*255./28.-1.5);
  float groundMask=outside*(1.-smoothstep(.6,2.45,above))*(1.-smoothstep(.46,.50,max(abs(plot.x-.5),abs(plot.y-.5))));
  vec3 q=(lightMatrix*vec4(wp,1.)).xyz;
  float zone=shadowCoverage(q);
  // Project along the sun so a patch of light continues around a corner and
  // remains anchored to the plaster, roof and grass as the camera moves.
  float facade=smoothstep(4.51,4.76,wall)*(1.-smoothstep(5.04,5.63,wall));
  float eaves=1.-smoothstep(2.72,3.64,wp.y);
  if(daylight>.5 && outside>0. && d<32. && wp.y<8.){
    vec2 plane=wp.xz-wp.y*sunAxis.xz/sunAxis.y;
    vec2 uv=mat2(.82,.57,-.57,.82)*plane*.134;
    uv+=.0028*sin(plane.yx*3.6+time*1.35)+.0035*sin(plane*1.6-time*.73);
    float softness=2.48+smoothstep(6.,26.,d)*1.04;
    float gap=textureLod(leafShade,uv,softness).r;
    float house=facade*eaves*smoothstep(.28,.98,wp.y);
    // A grazing projection collapses to a stripe on the west panels.
    // Unroll the curved plaster by exactly four repeats for a seamless wrap.
    if(facade>0.){
      float arc=atan(wp.x,3.82-wp.z)*.63661977;
      vec2 plaster=vec2(arc-.112*wp.y,.113*wp.y);
      plaster+=.0036*sin(plaster.yx*31.41593+time*1.18);
      float plasterGap=textureLod(leafShade,plaster,softness+.24).r;
      gap=mix(gap,plasterGap,smoothstep(.015,.52,facade));
    }
    float shafts=smoothstep(.025,.91,gap)*(.66+.62*noise(plane*.58));
    float weight=outside*(1.-smoothstep(19.,32.,d))*(1.-smoothstep(6.,8.,wp.y));
    vec3 shade=mix(vec3(.7,.795,.89),vec3(1.52,1.35,1.07),shafts);
    shade+=house*shafts*vec3(1.37,1.15,.84);
    shade+=house*smoothstep(.084,.25,c.g)*vec3(.29,.27,.22);
    c*=mix(vec3(1.),shade,weight*max(house,.38+.20*groundMask));
  }
  if(groundMask>.001){
    float occlusion=field.r;
    if(daylight>.5) {
      vec2 uv=wp.xz-wp.y*sunAxis.xz/sunAxis.y;
      float cloud=noise(uv*.137+time*.012)*.68+.32*noise(uv*.33);
      float leaf=field.g*(.36+.45*cloud);
      if(zone>.001) {
        // Small rotating disk of penumbra samples around the receiver.
        vec2 k=vec2(cos(seed*6.283),sin(seed*6.283))*.00078;
        vec3 a=vec3(k,0.), b=vec3(-k.y,k.x,0.);
        float shade=.25*(shadeAt(q+a)+shadeAt(q-a)+shadeAt(q+b)+shadeAt(q-b));
        leaf=mix(leaf,shade*.76+.16*field.g,zone);
      }
      occlusion=max(occlusion,leaf);
      c*=mix(vec3(1.),mix(vec3(.66,.77,.88), vec3(1.11,1.045,.92),smoothstep(.21,.69,cloud)),groundMask);
    }
    c*=mix(vec3(1.),vec3(.26,.36,.51),groundMask*occlusion);
  }
  // Warm local spill below the lanterns and cool skylight above the counter.
  if(interior>0. && focus==0.){
    vec3 rel=wp-vec3(0.,2.82,3.82);
    float pool=exp(-.38*dot(rel.xz,rel.xz));
    float ledge=exp(-2.*pow(abs(wall-3.62),2.)-.65*rel.y*rel.y);
    c*=mix(vec3(1.),vec3(.85,.82,.76)+vec3(.36,.23,.11)*ledge+.18*pool,interior);
    c+=vec3(.081,.036,.009)*interior*ledge*(1.-.81*daylight);
  }
  if(phase>.5 && wall<7.5 && wp.y<4. && focus==0.) {
    vec3 delta=wp-vec3(1.83,2.48,-1.07);
    delta.x=abs(delta.x)-.88;
    float lanterns=exp(-1.18*dot(delta,delta));
    float window=exp(-.67*pow(abs(wall-4.68),2.)-1.3*pow(abs(wp.y-2.15),2.));
    float level=phase==2.?1.:.42;
    c+=vec3(1.,.452,.094)*level*(.18*lanterns+.043*window)*(.38+.62*smoothstep(.008,.07,c.g));
  }
  if(d>2.){
    float travel=min(d,24.);
    float sunlit=0.;
    if(mistSamples>0 && daylight>.5 && facing>.12){
      vec3 ray=(lightMatrix*vec4(dir*travel,0.)).xyz;
      vec3 origin=(lightMatrix*vec4(eye,1.)).xyz;
      for(int i=0;i<12;i++){
        if(i>=mistSamples)break;
        vec3 samplePos=origin+ray*((float(i)+seed)/float(mistSamples));
        sunlit+=shadowCoverage(samplePos)*(1.-shadeAt(samplePos));
      }
      sunlit/=float(mistSamples);
    }
    vec3 haze=phase<.5?vec3(.326,.445,.47):phase<1.5?vec3(.63,.359,.204):vec3(.029,.049,.099);
    float valley=exp(-max(0.,wp.y-1.4)*.28);
    float airDepth=(1.-exp(-.015*max(0.,d-7.)))*(.16+.54*valley);
    // Thin veils of mist separate the foothills from the sunlit tree line.
    if(d>14. && wp.y<14. && daylight>.5){
      float band=noise(wp.xz*.095+vec2(.009*time,0.));
      airDepth+=.15*smoothstep(14.,34.,d)*(1.-smoothstep(1.,9.,wp.y+4.*band));
    }
    c=mix(c,haze,airDepth);
    float scatter=sunlit*pow(facing,3.)*smoothstep(2.,21.,travel);
    c+=amber*scatter*(.138+.044*lowSun)*(focus>0.?.44:1.);
  }
  return c;
}
`
