// materials.js: the twisted yarn surface, taken from the Material Palette app.
const R = (key, label, min, max, def, step = 0.01) => ({ key, label, type: 'range', min, max, def, step });
export const GROUPS = ['Textile'];
export const MATERIALS = [
{ id: '_yarn', hidden: true, name: 'Yarn', group: 'Textile', tile: 1, view: 1, depth: 0.05, micro: [40, .1], params: [R('twist', '', 0, 1, 1), R('fibre', '', 0, 1, .8), R('dull', '', 0, 1, .9)], looks: {},
  glsl: `float s=twist>.05?uv.x*2.+uv.y*2.:uv.y*2.;float ply=twist>.05?pow(abs(sin(PI*(uv.x*2.+uv.y*3.))),.6):1.;float f=twist>.05?vn(vec2(uv.x*2.+uv.y*3.,uv.y)*vec2(12.,3.),vec2(12.,3.))*.6+vn(vec2(uv.x*2.+uv.y*3.,uv.y)*vec2(26.,5.),vec2(26.,5.))*.4:vn(uv*vec2(3.,22.),vec2(3.,22.))*.6+vn(uv*vec2(6.,48.),vec2(6.,48.))*.4;
  o.h=mix(.8,ply,twist*.7)*.7+f*fibre*.4;o.c=vec3(.78+.3*(f-.5)*2.*.5*fibre+.1)*mix(1.,.55+.45*ply,twist*.8);o.r=dull;` },
];
