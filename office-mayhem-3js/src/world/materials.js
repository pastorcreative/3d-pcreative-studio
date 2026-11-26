import * as THREE from 'three';
export function createMaterials(){
 const mat=(color,roughness=.82,opts={})=>new THREE.MeshStandardMaterial({color,roughness,...opts});
 return {floorMat:mat('#4b4c41'),wallMat:mat('#55564c'),darkWall:mat('#30342e'),trimMat:mat('#777466'),deskMat:mat('#987451'),deskEdge:mat('#b08b5e'),metal:mat('#343936',.5,{metalness:.55}),chairMat:mat('#303a39',.52),fabric:mat('#596053'),paper:mat('#c6c0a8'),screen:mat('#a6b66f',.35,{emissive:'#354314',emissiveIntensity:.75}),glassMat:new THREE.MeshStandardMaterial({color:'#667e6d',roughness:.25,metalness:.25,transparent:true,opacity:.43}),bodyMat:mat('#465047'),pantsMat:mat('#333a36'),skinMat:mat('#c29068'),hairMat:mat('#302b27'),bootMat:mat('#242b26'),weaponMat:mat('#252a28',.4,{metalness:.65})};
}
