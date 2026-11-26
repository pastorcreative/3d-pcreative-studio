// Builds the player mesh hierarchy. Movement and aiming live in their own systems.
export class Player {
  constructor(THREE, world, kit) {
    this.THREE=THREE;
    const {box,cylinder,mat,materials}=kit;
    const {bodyMat,pantsMat,skinMat,hairMat,bootMat,weaponMat,metal}=materials;
// player, built from simple readable low-poly forms
const player=new THREE.Group();world.add(player);
const visual=new THREE.Group();player.add(visual);
const torso= new THREE.Mesh(new THREE.CylinderGeometry(.27,.34,.74,8),bodyMat);torso.position.y=.98;torso.castShadow=true;visual.add(torso);
const jacket=box(visual,0,.97,0,.58,.64,.39,bodyMat);jacket.rotation.z=-.035;
const head=cylinder(visual,0,1.55,0,.205,.23,.38,skinMat,9);const hair=new THREE.Mesh(new THREE.SphereGeometry(.22,9,6,0,Math.PI*2,0,Math.PI*.62),hairMat);hair.position.set(0,1.71,-.025);hair.scale.set(1,.8,1);visual.add(hair);
const face=box(visual,0,1.52,.18,.19,.15,.055,skinMat,false);const eyes=mat('#292b27');for(const x of [-.065,.065])box(visual,x,1.58,.211,.025,.025,.012,eyes,false);
for(const x of [-.16,.16]){const leg=box(visual,x,.4,0,.2,.64,.23,pantsMat);leg.name=x<0?'leftLeg':'rightLeg';box(visual,x,.11,.045,.22,.16,.35,bootMat)}
for(const x of [-.37,.37]){const arm=box(visual,x,1.06,.05,.18,.52,.19,bodyMat);arm.rotation.z=x<0?-.16:.16;arm.name=x<0?'leftArm':'rightArm'}
// weapon sits forward in right hand
const weapon=new THREE.Group();weapon.position.set(.35,1.12,.48);visual.add(weapon);box(weapon,0,0,.05,.13,.13,.47,weaponMat);box(weapon,0,-.13,-.01,.1,.23,.12,weaponMat);box(weapon,0,.07,.21,.055,.045,.2,metal,false);box(weapon,0,.085,.01,.045,.025,.23,mat('#91a46a',.4,{emissive:'#4e612a',emissiveIntensity:.6}),false);
player.position.set(-1,0,9.8);player.rotation.y=Math.PI;

    this.group=player; this.visual=visual; this.weapon=weapon; this.radius=.31;
    this.limbs=visual.children.filter(child=>child.name.endsWith('Leg')||child.name.endsWith('Arm'));
  }
}
