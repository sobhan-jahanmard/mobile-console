// The light on hair. A round, soft surface cannot show what makes hair look like hair: two shiny bands that run across the strands
// (Kajiya and Kay's model, one white from the surface, one deeper in the hair's own colour), light that comes through the tips from
// behind, and edges as fine as a strand. Works on every fighter whose hair is made of ribbons with the root at the top of the picture.

/** the light on one hair material; it follows the lights named 'key' and 'rim' of the scene */
export function hairLight(B, material, scene) {
  const find = (n) => scene.lights.find((l) => l.name === n), gl = scene.getEngine()._gl;
  let key = null, rim = null, soft = 0;
  const smooth = () => scene.postProcessRenderPipelineManager?.supportedPipelines?.find((p) => p._name === 'pp')?.samples > 1;
  class Hair extends B.MaterialPluginBase {
    constructor(m) { super(m, 'HairLight', 190, { HAIRLIGHT: false }); this._enable(true); }
    prepareDefines(d) { d.HAIRLIGHT = true; }
    getClassName() { return 'HairLight'; }
    getUniforms() {
      const list = ['hairKeyDir', 'hairKeyCol', 'hairRimDir', 'hairRimCol'];
      return { ubo: list.map((name) => ({ name, size: 4, type: 'vec4' })), fragment: list.map((n) => `uniform vec4 ${n};`).join(' ') };
    }
    bindForSubMesh(ubo) {
      key ||= find('key'); rim ||= find('rim');
      const put = (n, l, w) => { const d = l?.direction, s = d ? -1 / Math.hypot(d.x, d.y, d.z) : 0; ubo.updateFloat4(n, d ? d.x * s : 0, d ? d.y * s : 1, d ? d.z * s : 0, w); };
      const tone = (n, l, k) => { const s = (l?.intensity || 0) * k; ubo.updateFloat4(n, (l?.diffuse.r || 0) * s, (l?.diffuse.g || 0) * s, (l?.diffuse.b || 0) * s, 0); };
      put('hairKeyDir', key, soft); put('hairRimDir', rim, 0); tone('hairKeyCol', key, 1); tone('hairRimCol', rim, 0.42);
    }
    getCustomCode(type) {
      return type !== 'fragment' ? null : {
        CUSTOM_FRAGMENT_DEFINITIONS: `
          float hairBand(vec3 t, vec3 h, float e) { float d = dot(t, h); return pow(max(1. - d * d, 0.), e * .5) * smoothstep(-1., 0., d); }
          void hairShine(vec3 t, vec3 n, vec3 v, vec3 l, vec3 c, vec3 own, float grain, inout vec3 to) {
            vec3 h = normalize(l + v); own *= min(1., .13 / max(dot(own, vec3(.3, .6, .1)), .001)); float wrap = clamp((dot(n, l) + .35) / 1.35, 0., 1.);
            to += c * wrap * (hairBand(normalize(t + n * (-.10 + grain * .22)), h, 80.) * .11 * (.25 + grain) + own * hairBand(normalize(t + n * (.16 + grain * .30)), h, 18.) * 1.15);
            to += c * own * pow(clamp(dot(-v, l), 0., 1.), 4.) * .9;                 // from behind, through the tips
          }`,
        CUSTOM_FRAGMENT_UPDATE_ALPHA: `
          vec2 hairPx = vAlbedoUV * 1024.; float hairLod = max(0., .5 * log2(max(dot(dFdx(hairPx), dFdx(hairPx)), dot(dFdy(hairPx), dFdy(hairPx)))));
          float hairA = albedoTexture.a * (1. + hairLod * .28);                       // far away the strands blend into each other and must not thin out
          float hairCut = clamp((hairA - .40) / max(fwidth(hairA), .12) + .5, 0., 1.);
          if (hairCut < mix(.5, .04, hairKeyDir.w)) discard;`,
        CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
          { vec3 hairT = normalize(TBN[1]), hairN = normalize(geometricNormalW), hairC = vec3(0.); float hairG = clamp(dot(albedoTexture.rgb, vec3(1.4)) * 3.2, 0., 1.);
            hairShine(hairT, hairN, viewDirectionW, hairKeyDir.xyz, hairKeyCol.rgb, surfaceAlbedo, hairG, hairC);
            hairShine(hairT, hairN, viewDirectionW, hairRimDir.xyz, hairRimCol.rgb, surfaceAlbedo, hairG, hairC);
            finalEmissive += hairC * smoothstep(.02, .5, vColor.r); }`,
        CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: 'finalColor.a = hairCut;',
      };
    }
  }
  new Hair(material);
  return {
    /** the mesh that wears it: partly covered pixels at the edge of every strand */
    wear(mesh) {
      mesh.onBeforeRenderObservable.add(() => { soft = smooth() ? 1 : 0; if (soft) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, false); } });
      mesh.onAfterRenderObservable.add(() => { if (soft) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, true); } });
    },
  };
}
