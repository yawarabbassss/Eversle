import * as THREE from 'three'

export const NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<10;i++){if(i>=o)break;s+=a*n3(p);p=p*2.03+vec3(3.1,1.7,2.3);a*=.5;}return s;}
`

/** Land height and cloud cover are rendered ahead of time by tools/planet.mjs, so the visitor's GPU only samples them. */
async function load(renderer, name, width) {
  const res = await fetch(`${import.meta.env.BASE_URL}planet-${name}.webp`)
  if (!res.ok) throw new Error(`planet-${name}.webp: ${res.status}`)
  const bitmap = await createImageBitmap(await res.blob(), { imageOrientation: 'flipY', resizeWidth: width, resizeHeight: width / 2 })
  const tex = new THREE.Texture(bitmap)
  tex.flipY = false; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  tex.needsUpdate = true
  renderer.initTexture(tex)
  return tex
}

export async function makePlanet(renderer, size) {
  const [land, cloud] = await Promise.all([load(renderer, 'land', Math.min(size, 2048)), load(renderer, 'cloud', size)])
  const sun = new THREE.Vector3(-0.45, 0.55, 0.75).normalize()
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(1, 160, 100),
    new THREE.ShaderMaterial({
      uniforms: { land: { value: land }, cloud: { value: cloud }, sun: { value: sun }, shift: { value: 0 }, texel: { value: 1 / size } },
      vertexShader: `varying vec2 vUv;varying vec3 vN;varying vec3 vP;
      void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: /* glsl */ `uniform sampler2D land,cloud;
      float hgt(vec2 u){return texture2D(land,u).r*.6+.3;}
      uniform vec3 sun;uniform float shift,texel;varying vec2 vUv;varying vec3 vN;varying vec3 vP;
      void main(){
        vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
        float h=hgt(vUv),grit=texture2D(cloud,vUv*vec2(4.,3.)).r;
        float ld=smoothstep(.505,.522,h),shore=smoothstep(.43,.51,h);
        vec3 sea=mix(vec3(.075,.045,.42),vec3(.27,.17,.95),shore);
        sea=mix(sea,vec3(.52,.45,1.),smoothstep(.485,.512,h)*.75);
        vec3 ground=mix(vec3(.57,.48,.90),vec3(.88,.83,.99),smoothstep(.52,.68,h));
        float relief=(hgt(vUv+vec2(texel*4.,-texel*4.))-h)*12.;
        ground*=1.-clamp(relief,-.25,.35);
        ground=mix(ground,vec3(.40,.33,.74),grit*.3);
        vec3 col=mix(sea,ground,ld);
        vec2 cuv=vUv+vec2(shift,0.);
        float cl=texture2D(cloud,cuv).r,sh=texture2D(cloud,cuv+vec2(.006,-.007)).r;
        col*=1.-sh*.42*(1.-cl);
        float edge=(texture2D(cloud,cuv+vec2(-texel*5.,texel*6.)).r-cl)*1.3;
        col=mix(col,vec3(.99,.985,1.)-clamp(edge,0.,.32)*vec3(.9,.95,.5),cl);
        float d=dot(n,sun);
        float gl=pow(max(dot(reflect(-sun,n),v),0.),26.)*(1.-ld)*(1.-cl)*.35;
        col=col*(.42+.72*smoothstep(-.35,.8,d))+gl;
        float f=pow(1.-max(dot(n,v),0.),2.6);
        col=mix(col,vec3(.80,.76,1.),f*.85);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.13, 96, 64),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vN;varying vec3 vP;void main(){vN=normalize(mat3(modelMatrix)*normal);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      fragmentShader: 'varying vec3 vN;varying vec3 vP;void main(){float a=pow(clamp(-dot(normalize(vN),normalize(cameraPosition-vP))*2.1,0.,1.),2.4);gl_FragColor=vec4(.52,.44,1.,a*.75);}',
    }),
  )
  const group = new THREE.Group()
  group.add(planet, halo)
  return { group, planet, update: t => { planet.material.uniforms.shift.value = t * 0.0006 } }
}
