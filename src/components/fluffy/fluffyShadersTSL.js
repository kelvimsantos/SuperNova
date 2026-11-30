import * as THREE from 'three';
import {
  MeshBasicNodeMaterial,
  cameraPosition,
  distance,
  dot,
  float,
  mix,
  modelWorldMatrix,
  mx_noise_vec3,
  normalize,
  positionLocal,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  uv,
  vec3,
  vec4,
} from 'three/nodes';
import { canopySharedUniforms } from './fluffyShaders.js';

const WIND_DIRECTION = new THREE.Vector3(1, 0, 1).normalize();

// Equivalente TSL do createCanopyMaterial (GLSL). O WebGPURenderer ignora
// onBeforeCompile, então o efeito precisa ser montado com nós: mesmo perlin
// de vento, mesmo gradiente de cor e a mesma normal "para cima" em view.
export const createCanopyMaterialTSL = ({ alphaMap, treeCenter }) => {
  const u = canopySharedUniforms;

  // Unlit de propósito: o efeito original é um gradiente autorado, e a
  // iluminação do Lambert (normal fixa + shadow map) produzia bandas escuras
  // na copa. Sem luz, o gradiente sai exatamente como foi configurado.
  const material = new MeshBasicNodeMaterial({
    side: THREE.DoubleSide,
    alphaTest: 0.5,
    transparent: false,
  });

  // Uniforms reaproveitam os objetos compartilhados do modo WebGL, então
  // updateCanopyUniforms() alimenta os dois renderers sem duplicação.
  const uTime = uniform(u.uTime);
  const uWindStrength = uniform(u.uWindStrength);
  const uWindFrequency = uniform(u.uWindFrequency);
  const uWindSpeed = uniform(u.uWindSpeed);
  const uWindLodStart = uniform(u.uWindLodStart);
  const uWindLodEnd = uniform(u.uWindLodEnd);
  const uTreeCenter = uniform(treeCenter.clone());
  const uLightDirection = uniform(u.uLightDirection);
  const uGradientStart = uniform(u.uGradientStart);
  const uGradientEnd = uniform(u.uGradientEnd);
  const uLitColor = uniform(u.uLitColor);
  const uShadowColor = uniform(u.uShadowColor);
  const uHighlightColor = uniform(u.uHighlightColor);
  const uHighlightStart = uniform(u.uHighlightStart);
  const uHighlightEnd = uniform(u.uHighlightEnd);

  // Vento por vértice, com LOD por distância da câmera (cnoise é caro)
  const time = uTime.mul(uWindSpeed);
  const treeWorldPos = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
  const windLod = float(1).sub(
    smoothstep(uWindLodStart, uWindLodEnd, distance(treeWorldPos.xz, cameraPosition.xz)),
  );
  const noise = mx_noise_vec3(positionLocal.mul(uWindFrequency).add(vec3(0, 0, time))).x;
  const displacement = noise
    .mul(uWindStrength)
    .mul(positionLocal.y.div(8))
    .mul(windLod);

  material.positionNode = positionLocal.add(vec3(WIND_DIRECTION).mul(displacement));

  // Gradiente sombra → luz → realce conforme o alinhamento com a luz
  const lightAlignment = dot(normalize(positionWorld.sub(uTreeCenter)), uLightDirection);
  const baseColor = mix(
    uShadowColor,
    uLitColor,
    smoothstep(uGradientStart, uGradientEnd, lightAlignment),
  );
  const gradientColor = mix(
    baseColor,
    uHighlightColor,
    smoothstep(uHighlightStart, uHighlightEnd, lightAlignment),
  );

  material.colorNode = gradientColor;
  // NodeMaterial não aplica alphaMap sozinho; o canal usado é o verde
  material.opacityNode = texture(alphaMap, uv()).g;

  return material;
};
