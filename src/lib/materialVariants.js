/* A material shared by instanced and plain meshes, by instances with and without colours, or by shadow-receiving and non-receiving
 * meshes, makes three.js switch its shader setup back and forth on every draw. Give each kind
 * of mesh its own copy (same look, shared uniforms): the switching, and its cost, disappear. */
function variant(mat, key) {
  const c = mat.clone()
  c.onBeforeCompile = mat.onBeforeCompile
  c.customProgramCacheKey = mat.customProgramCacheKey
  c.userData = mat.userData // shared uniforms (time etc.) stay shared
  c.__vkey = key
  return c
}
export function splitVariants(scene) {
  let n = 0
  scene.traverse((o) => {
    const mat = o.material
    if (!o.isMesh || !mat || Array.isArray(mat) || !mat.isMeshStandardMaterial) return
    const key = (o.isInstancedMesh ? 'I' : 'M') + (o.instanceColor ? 'c' : '-') + (o.receiveShadow ? 'r' : '-')
    if (!mat.__vkey) mat.__vkey = key
    if (mat.__vkey === key) return
    const base = mat.__base ?? mat
    base.__variants ??= {}
    o.material = base.__variants[key] ??= Object.assign(variant(base, key), { __base: base })
    n++
  })
  return n
}
