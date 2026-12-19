export const vs = `
attribute vec3 tint, light;
attribute float kind;
varying vec3 N,C,L,P,W;
varying vec2 st;
varying float k;
void main(){
 N=normal;C=tint;L=light;st=uv;k=kind;P=position;
 W=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

export const fs = `
varying vec3 N,C,L,P,W;
varying vec2 st;
varying float k;
uniform vec3 eye;
float sat(float a){return clamp(a,0.,1.);}
float rnd(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),f.x),mix(rnd(i+vec2(0.,1.)),rnd(i+1.),f.x),f.y);
}
vec3 tonemap(vec3 c){
 c=max(c,vec3(0.));
 return pow(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),vec3(.454545));
}
void main(){
 vec3 camDir=cameraPosition-W;
 vec3 v=normalize(mix(eye,dot(camDir,camDir)>1e-6?normalize(camDir):eye,.86));
 vec3 n=normalize(N+vec3(1e-7));
 if(dot(n,v)<0.)n=-n;

 vec3 key=normalize(vec3(-.57,.708,.415)),rim=normalize(vec3(.54,.41,-.74));
 float ao=L.r,soft=L.g,back=L.b;
 float a=st.x*2.-1.,t=st.y;
 vec3 base=C;

 // Crystal morning dewdrops: refractive petal magnification, focal caustic & dual sun pinpoint glints
 if(k>4.5){
   float nv0=sat(dot(n,v));
   float fres0=.024+.976*pow(1.-nv0,4.4);
   vec3 bounce=reflect(-v,n);
   vec3 refr=refract(-v,n,.75);
   float sky=smoothstep(-.35,.42,bounce.y);
   float spec1=pow(sat(dot(bounce,key)),76.)*1.35+pow(sat(dot(bounce,key)),18.)*.22;
   float spec2=pow(sat(dot(bounce,rim)),96.)*1.15;
   float caustic=pow(sat(.52*dot(n,-key)+.48*dot(refr,-key)),4.2)+.55*pow(sat(dot(refr,-rim)),5.);
   vec3 envCol=mix(vec3(.56,.46,.38),vec3(.68,.84,.98),sky);
   vec3 lens=base*(.52+.68*(1.-nv0))+caustic*(.46+.95*base)*vec3(1.06,.94,.82);
   vec3 water=mix(lens*(ao+.52),envCol*(.48+.62*ao),fres0*.78);
   water+=(spec1*vec3(4.6,4.35,3.95)+spec2*vec3(3.6,3.4,3.1))*(.38+.62*max(soft,ao));
   gl_FragColor=vec4(water,1.);
   return;
 }

 // Screen-space cotangent frame from object-space P & UV derivatives for true 3D micro-relief
 vec3 dp1=dFdx(P),dp2=dFdy(P);
 vec2 duv1=dFdx(st),duv2=dFdy(st);
 vec3 dp2p=cross(dp2,n),dp1p=cross(n,dp1);
 vec3 T=dp2p*duv1.x+dp1p*duv2.x;
 vec3 B=dp2p*duv1.y+dp1p*duv2.y;
 float invm=inversesqrt(max(dot(T,T),dot(B,B))+1e-10);
 T*=invm;B*=invm;
 float uvFoot=dot(duv1,duv1)+dot(duv2,duv2);
 float detail=clamp(1./(1.+30.*uvFoot),.16,1.);
 float micro=clamp(1./(1.+175.*uvFoot),.04,1.);

 float bu=0.,bv=0.;
 float shine=.018,coat=0.,coatPow=60.,power=22.,trans=.36,fuzz=.06,heart=0.,aniso=0.;
 vec3 fuzzTint=vec3(0.),extraGlow=vec3(0.),specTint=vec3(1.,.9,.76);
 float fine=rnd(gl_FragCoord.xy);

 if(k<.5){
   // Rose petals: fanning dichotomous silk venation, conical epidermal velvet & quartered heart SSS
   float whorl=sat(k/.42);
   heart=(1.-whorl)*(1.-.42*t);
   float fan=a/(.36+.68*t);
   float q=fan+.015*sin(6.5*t+3.3*a)+.01*(noise(st*vec2(12.,6.))-.5);
   float n1=noise(vec2(q*20.,t*4.5));
   float rib1=sin(q*76.+1.1*n1);
   float rib2=sin(q*218.+1.4*noise(vec2(q*52.,t*8.5)));
   float veinMask=(.32+.68*smoothstep(.0,.34,t))*(1.-.22*smoothstep(.88,1.,t));
   bu=(.155*cos(q*76.+1.1*n1)*detail+.068*cos(q*218.)*micro)*veinMask;
   bv=.044*cos(t*26.+a*5.+n1*2.)*detail;

   // Conical epidermal papillae micro-domes
   vec2 cell=st*vec2(350.,250.);
   float g0=noise(cell),gx=noise(cell+vec2(.42,0.)),gy=noise(cell+vec2(0.,.42));
   bu+=(gx-g0)*.22*micro;
   bv+=(gy-g0)*.22*micro;

   float lines=.5+.5*rib1;
   float w=noise(vec2(q*38.,t*4.));
   base*=.89+.1*w+.085*lines+.045*g0+.028*rib2*micro;
   // Sunlit porcelain-gold rim kiss on delicate rolled petal margins
   float margin=smoothstep(.90,1.,t);
   base+=vec3(.095,.058,.032)*margin*(.45+.55*whorl);

   trans=mix(.68,.54,whorl);
   fuzz=mix(.115,.165,whorl)*(.78+.44*g0);
   shine=.016+.012*whorl;
   power=18.;
   coat=.014*micro;coatPow=46.;
   // Multi-scattered chromatic ruby-crimson & nectar-amber glow deep inside quartered rose hearts
   vec3 deepCore=base*base*vec3(2.45,.76,.44)+vec3(.11,.026,.009);
   extraGlow=deepCore*heart*(.24+.58*soft+.52*back+.22*(1.-ao));
 }else if(k<1.5){
   if(k<1.1){
     // Serrated compound rose leaflets: crisp 3D central midrib, arcuate lateral veins & waxy cuticle
     float mid=a*12.;
     float midBell=exp(-mid*mid);
     bu-=.42*mid*midBell*(1.-.45*t)*detail;

     float lat=(t-pow(abs(a),1.12)*(.26-.07*t)+.028*sin(t*8.5+a*2.))*8.5;
     float vf=fract(lat)-.5;
     float vBell=exp(-vf*vf*26.)*smoothstep(.04,.17,abs(a))*(1.-smoothstep(.88,1.,abs(a)));
     float dLat=(-.36*vf*vBell+.085*cos(fract(lat)*6.28318)*smoothstep(.08,.25,abs(a)))*detail;
     bu+=dLat*(-1.9*(a>=0.?1.:-1.));
     bv+=dLat*3.1;

     float gr=noise(st*vec2(148.,74.));
     base*=.88+.16*gr+.15*vBell;
     base+=vec3(.095,.092,.028)*midBell*(1.-.35*t);
     shine=.058;power=24.;
     coat=.095;coatPow=62.;
     trans=.46;fuzz=.042;
   }else if(k<1.28){
     // Silvery-sage Eucalyptus foliage: powdery glaucous wax bloom & soft intramarginal veins
     float arc=sin((t-abs(a)*.16)*34.+noise(st*18.)*2.);
     bu=.075*arc*(a>=0.?1.:-1.)*detail;
     bv=.065*arc*detail;
     base*=.9+.17*noise(st*vec2(120.,64.));
     shine=.028;power=20.;trans=.48;fuzz=.155;
     fuzzTint=vec3(.72,.87,.83);
   }else{
     // Sculpted 5-sepal rose calyx: longitudinal fibrous ribs & mossy glandular grain
     float rib=sin(a*44.+noise(st*22.)*1.5);
     bu=.15*cos(a*44.)*detail;
     bv=.05*(noise(st*vec2(65.,110.))-.5)*micro;
     base*=.88+.18*noise(st*vec2(96.,52.))+.06*rib;
     shine=.036;power=24.;trans=.38;fuzz=.085;
   }
 }else if(k<2.5){
   // Stems, petioles, swollen urn receptacles & ruby-amber thorns
   float fib=st.x*82.+1.8*noise(st*vec2(22.,7.));
   bu=.135*cos(fib)*detail;
   base*=.8+.34*noise(st*vec2(34.,9.));
   bool isThorn=k>2.15;
   shine=isThorn?.078:.042;
   coat=isThorn?.06:.025;coatPow=48.;
   power=30.;
   trans=isThorn?.45:.15;
 }else if(k<3.5){
   if(k<3.1){
     // Waxflower waxy petals: crystalline cellular sheen & blush mid-streak
     float streak=exp(-a*a*14.)*(1.-.6*t);
     bu=-.12*a*streak*detail+(noise(st*130.)-.5)*.14*micro;
     bv=(noise(st*130.+4.1)-.5)*.14*micro;
     base=mix(base,base*vec3(1.04,.84,.88),streak*.35);
     shine=.062;coat=.075;coatPow=54.;power=32.;trans=.64;fuzz=.075;
   }else if(k<3.3){
     // Chamomile ivory ray florets: 3 delicate longitudinal botanical pleats
     bu=.165*cos(a*18.85)*detail;
     base*=.95+.07*sin(a*18.85)+.05*noise(st*vec2(80.,30.));
     shine=.026;power=22.;trans=.6;fuzz=.095;
   }else{
     // Golden chamomile pollen dome & glossy waxflower nectar cup
     float g1=noise(st*58.),g2=noise(st*58.+vec2(.45,.35));
     bu=(g2-g1)*.42*detail;
     bv=(noise(st*58.+vec2(-.35,.45))-g1)*.42*detail;
     bool nectar=base.r>.3&&base.g<.32;
     base*=.88+.24*g1;
     shine=nectar?.11:.024;
     coat=nectar?.14:.0;coatPow=64.;
     trans=.42;
     fuzz=nectar?.04:.165;
     if(!nectar)fuzzTint=vec3(1.,.86,.38);
   }
 }else{
   // Woven burgundy silk satin ribbon with twisted 24k gold bullion selvedge trim
   float edgeDist=abs(abs(a)-.912);
   float trim=1.-smoothstep(.014,.036,edgeDist);
   float weaveU=sin(st.x*340.),weaveV=sin(t*145.);
   bu=.085*cos(st.x*340.)*micro;
   bv=.055*cos(t*145.)*micro;

   // Raised diagonal twisted gold bullion cord relief along both ribbon borders
   float cord=a*96.+t*230.;
   bu=mix(bu,.34*cos(cord)*detail-.22*(abs(a)-.912)*28.*detail,trim);
   bv=mix(bv,.26*cos(cord)*detail,trim);

   vec3 goldCol=vec3(.96,.66,.21)*(.88+.24*sin(cord));
   base=mix(base*(.9+.18*noise(vec2(st.x*250.,t*28.))+.04*weaveU*weaveV*micro),goldCol,trim);
   shine=mix(.065,.28,trim);
   coat=mix(.02,.18,trim);coatPow=72.;
   power=mix(36.,64.,trim);
   trans=.05*(1.-trim);
   fuzz=.125*(1.-trim);
   aniso=.24*(1.-trim);
   specTint=mix(vec3(1.,.84,.78),vec3(1.,.88,.54),trim);
 }

 // Apply cotangent micro-relief normal perturbation
 n=normalize(n-(T*bu+B*bv));
 if(dot(n,v)<0.)n=-n;

 float nv=sat(dot(n,v)),nl=dot(n,key),nr=dot(n,rim),fres=pow(1.-nv,3.);
 float wrap=sat(.31+.69*nl)+trans*sat(-nl);
 float rw=sat(.21+.79*nr)+trans*sat(-nr);
 vec3 warm=vec3(1.,.85,.71),pale=vec3(.69,.835,1.);

 vec3 light=vec3(.046,.02,.025)+pale*(.405+.19*n.y)*ao+
     warm*(1.88*soft*wrap)+vec3(1.,.76,.52)*back*(1.74*rw);

 vec3 Hk=normalize(key+v),Hr=normalize(rim+v);
 float nhk=sat(dot(n,Hk)),nhr=sat(dot(n,Hr));
 float spec=pow(nhk,power)*soft;
 float glint=pow(nhr,power)*back;

 vec3 color=base*light+extraGlow;
 color+=shine*specTint*(warm*spec+vec3(1.,.89,.7)*glint*1.92);

 if(coat>.001){
   float cSpec=pow(nhk,coatPow)*soft+pow(nhr,coatPow)*back*1.45;
   color+=coat*vec3(1.,.95,.86)*cSpec;
 }

 // Anisotropic Kajiya-Kay woven silk satin band along ribbon float threads
 if(aniso>.001){
   vec3 Bn=normalize(B+vec3(1e-6));
   float bHk=dot(Bn,Hk),bHr=dot(Bn,Hr);
   float sKey=pow(sqrt(max(0.,1.-bHk*bHk)),24.)*sat(.35+.65*nl)*soft;
   float sRim=pow(sqrt(max(0.,1.-bHr*bHr)),30.)*sat(.3+.7*nr)*back;
   color+=aniso*(base*1.35+vec3(.26,.09,.07))*(1.45*sKey+1.2*sRim);
 }

 vec3 sheenCol=dot(fuzzTint,fuzzTint)>.01?fuzzTint:(sqrt(max(base,vec3(0.)))+.13);
 color+=fuzz*sheenCol*fres*(ao+.74*soft+back*1.55);
 color+=.022*back*max(nr,0.)*(base*.45+vec3(1.,.67,.36)*.55);

 gl_FragColor=vec4(color*.84+(fine-.5)*.008,1.);
}`

export const backdrop = `
varying vec2 screen;
uniform float ratio;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
void main(){
 vec2 xy=(screen-.5)*vec2(ratio,1.);
 vec3 bg=vec3(.021,.042,.06);
 bg+=vec3(.076,.147,.15)*exp(-2.55*dot(xy,xy));
 vec2 d=xy-vec2(-.38,.46);
 bg+=vec3(.19,.158,.11)*exp(-5.1*dot(d,d));
 vec2 f=xy-vec2(.37,.08);
 bg+=vec3(.095,.037,.034)*exp(-10.*dot(f,f));
 float shaft=xy.x+.59*xy.y;
 bg+=vec3(.037,.032,.021)*pow(.5+.5*cos(shaft*22.+.48*sin(shaft*32.)),4.)*exp(-5.*dot(d,d));
 for(int i=0;i<3;i++){
  float j=float(i);
  vec2 cell=xy*(6.+j*6.)+j*3.3;
  vec2 id=floor(cell);
  vec2 a=fract(cell)-.18-.64*vec2(hash(id),hash(id+6.));
  float h=hash(id+31.8);
  float rad=.028+.093*hash(id-3.);
  bg+=vec3(1.,.75,.43)*smoothstep(.68,1.,h)*(.013+j*.012)*(1.-smoothstep(rad*.24,rad*1.49,length(a)));
 }
 vec2 dust=mat2(.91,.419,-.419,.91)*xy*15.;
 vec2 k=floor(dust);
 vec2 s=fract(dust)-.18-.64*vec2(hash(k+vec2(14.1,86.3)),hash(k+vec2(4.71,9.91)));
 float brightness=pow(hash(k+vec2(32.4,6.5)),5.2);
 float radius=length(s);
 bg+=vec3(.89,.61,.285)*brightness*(.54*exp(-radius*radius*1760.)+.09*exp(-radius*radius*73.));
 bg+=.015*(hash(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(bg,1.);
}`
