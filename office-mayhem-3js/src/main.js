import * as THREE from 'three';
import './style.css';
import {createCombat} from './combat.js';

const canvas=document.querySelector('#game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.32;
const scene=new THREE.Scene(); scene.background=new THREE.Color('#171a16'); scene.fog=new THREE.FogExp2('#171a16',.018);
const camera=new THREE.OrthographicCamera(-16,16,10,-10,.1,150);
const cameraOffset=new THREE.Vector3(20,27,20);
const hemi=new THREE.HemisphereLight('#d4dfba','#28251f',1.35); scene.add(hemi);
const key=new THREE.DirectionalLight('#ffe3ae',2.2); key.position.set(-10,24,8); key.castShadow=true; key.shadow.mapSize.set(2048,2048); key.shadow.camera.left=-25;key.shadow.camera.right=25;key.shadow.camera.top=25;key.shadow.camera.bottom=-25;key.shadow.bias=-.00025;scene.add(key);
const fill=new THREE.DirectionalLight('#a8bca0',.8);fill.position.set(8,12,-15);scene.add(fill);
const mat=(color,roughness=.82,opts={})=>new THREE.MeshStandardMaterial({color,roughness,...opts});
const floorMat=mat('#4b4c41'),wallMat=mat('#55564c'),darkWall=mat('#30342e'),trimMat=mat('#777466'),deskMat=mat('#987451'),deskEdge=mat('#b08b5e'),metal=mat('#343936',.5,{metalness:.55}),chairMat=mat('#303a39',.52),fabric=mat('#596053'),paper=mat('#c6c0a8'),screen=mat('#a6b66f',.35,{emissive:'#354314',emissiveIntensity:.75}),glassMat=new THREE.MeshStandardMaterial({color:'#667e6d',roughness:.25,metalness:.25,transparent:true,opacity:.43});
const world=new THREE.Group();scene.add(world);
function box(parent,x,y,z,w,h,d,material,cast=true,receive=true){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=receive;parent.add(o);return o}
function cylinder(parent,x,y,z,r1,r2,h,material,segments=12){const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function pointLight(x,y,z,color,intensity,distance){const l=new THREE.PointLight(color,intensity,distance,2);l.position.set(x,y,z);l.castShadow=true;world.add(l)}
// One connected, open-top office floor plan. Doors are gaps in the low interior walls.
box(world,0,-.3,0,34,.6,25,floorMat,false,true);
// exterior walls
box(world,0,2,-12.35,34,4,.7,wallMat);box(world,-16.65,2,0,.7,4,25,wallMat);box(world,16.65,2,0,.7,4,25,wallMat);
// south facade split into windows, wall piers and a front entrance
box(world,-12.9,2,12.35,6.2,4,.7,wallMat);box(world,-4.35,2,12.35,4.7,4,.7,wallMat);box(world,6.25,2,12.35,8.9,4,.7,wallMat);box(world,15.7,2,12.35,1.1,4,.7,wallMat);
// tall industrial window panes and crossbars on south wall
for(const x of [-8.6,-5.9,-1.3,1.3,10.4,13.1]){box(world,x,2,12.32,.1,3.55,.13,metal,false);box(world,x,2,12.27,2.45,.09,.14,metal,false)}
for(const x of [-7.25,0,11.75])box(world,x,2,12.55,2.45,3.5,.045,glassMat,false,false);
box(world,-7.25,2,12.22,2.7,.12,.16,trimMat,false);box(world,0,2,12.22,2.7,.12,.16,trimMat,false);box(world,11.75,2,12.22,2.7,.12,.16,trimMat,false);
// main cross walls, deliberately interrupted for broad doorways
box(world,-5.35,1.55,-7.95,21.3,3.1,.42,wallMat);box(world,-5.35,1.55,-1.65,21.3,3.1,.42,wallMat);
box(world,10.45,1.55,-4.8,.42,3.1,6.4,wallMat);
box(world,-5.5,1.55,4.1,21,3.1,.42,darkWall);
// wall end caps and door frames
for(const [x,z,w,d] of [[-15.9,-7.95,.6,.65],[5.2,-7.95,.6,.65],[-15.9,-1.65,.6,.65],[5.2,-1.65,.6,.65],[-15.8,4.1,.65,.65],[5,4.1,.65,.65]])box(world,x,1.65,z,w,3.3,d,trimMat);
// office rooms named by subtle floor inlays
for(const [x,z,w,d] of [[-10,-5,10.5,5.1],[0,-5,10.2,5.1],[12.8,-5,10.7,5.1],[-10,2,10.4,8.2],[0,2,10.2,8.2],[11.5,2,9.8,8.2],[0,8.2,31,6]]){
const decal=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat('#5a5547',1,{side:THREE.DoubleSide}));decal.rotation.x=-Math.PI/2;decal.position.set(x,.012,z);world.add(decal)}
// fluorescent ceiling strips, warm desk pools
for(const [x,z] of [[-9,-6],[-1,-6],[8,-6],[-10,2],[2,2],[12,2],[0,9]]){
box(world,x,3.65,z,2.6,.055,.22,mat('#c4d39b',.35,{emissive:'#829d50',emissiveIntensity:1.4}),false);
if(x===-9||x===8||x===2||x===0)pointLight(x,3.35,z,'#d8e8b0',16,8)
}
// collision geometry aligned to walls and furniture
const obstacles=[];
function obstacle(x,z,w,d){obstacles.push({x,z,w,d})}
function wall(x,z,w,d,h=3.5,y=1.75,material=wallMat){box(world,x,y,z,w,h,d,material);obstacle(x,z,w,d)}
// outer bounds as solid collision strips
obstacle(0,-12.35,34,.7);obstacle(-16.65,0,.7,25);obstacle(16.65,0,.7,25);obstacle(0,12.35,34,.7);
for(const [x,z,w] of [[-12.9,12.35,6.2],[-4.35,12.35,4.7],[6.25,12.35,8.9],[15.7,12.35,1.1]])obstacle(x,z,w,.7);
for(const [x,w] of [[-5.35,21.3]]){wall(x,-7.95,w,.42);wall(x,-1.65,w,.42)} wall(10.45,-4.8,.42,6.4);wall(-5.5,4.1,21,.42,3.1,1.55,darkWall);
for(const [x,z,w,d] of [[-15.9,-7.95,.6,.65],[5.2,-7.95,.6,.65],[-15.9,-1.65,.6,.65],[5.2,-1.65,.6,.65],[-15.8,4.1,.65,.65],[5,4.1,.65,.65]])obstacle(x,z,w,d);

// Set dressing: workstation, monitor, rolling chair, papers and a little desolation.
function makeDesk(x,z,rot=0,clutter=true){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;world.add(g);
box(g,0,1.13,0,2.45,.16,1.15,deskMat);box(g,0,1.22,0,2.51,.045,1.2,deskEdge,false);
for(const sx of [-1,1])for(const sz of [-1,1])box(g,sx*1.02,.53,sz*.42,.09,1.02,.09,metal);
box(g,0,.66,-.43,2.1,.09,.12,metal);box(g,-.42,.76,.34,.74,.48,.48,mat('#4a4b40'));box(g,-.42,.78,.6,.67,.04,.025,metal,false);
box(g,.19,1.19,-.29,.71,.49,.065,metal);box(g,.19,1.2,-.25,.64,.4,.025,mat('#26302d',.35,{emissive:'#16201d',emissiveIntensity:.6}),false);
box(g,.19,1.2,-.232,.57,.34,.008,screen,false);
box(g,.19,.925,-.26,.09,.035,.12,metal);box(g,.19,.9,-.26,.34,.035,.22,metal);
box(g,.2,1.24,.2,.44,.025,.29,paper,false);box(g,.22,1.26,.22,.28,.005,.015,mat('#89906b'),false);
if(clutter){cylinder(g,-.77,1.23,.34,.1,.075,.08,metal);cylinder(g,-.77,1.3,.34,.072,.06,.07,mat('#43382b'));box(g,-.91,1.23,.6,.42,.035,.25,paper,false)}
// chair: five feet, caster column, seat and padded back
const chair=new THREE.Group();chair.position.set(0,0,2.12);g.add(chair);cylinder(chair,0,.2,0,.075,.095,.4,metal);
box(chair,0,.44,0,.82,.16,.79,chairMat);box(chair,0,.94,-.32,.78,.94,.14,chairMat);box(chair,0,.94,-.235,.6,.73,.025,fabric,false);
for(let i=0;i<5;i++){const a=i*Math.PI*2/5;box(chair,Math.cos(a)*.35,.13,Math.sin(a)*.35,.48,.07,.075,metal)}
for(let i=0;i<5;i++){const a=i*Math.PI*2/5;cylinder(chair,Math.cos(a)*.55,.06,Math.sin(a)*.55,.075,.075,.1,mat('#181c19'),10)}
return g}
// workstations on the open-office side and in rooms
const deskSpecs=[[-11,8.2,0],[-7.4,8.2,0],[-3.8,8.2,0],[2.8,8.2,0],[6.4,8.2,0],[10,8.2,0],[13.5,8.2,0],[-12,1.75,Math.PI/2],[-8.3,1.75,Math.PI/2],[-4.7,1.75,Math.PI/2],[0,1.65,Math.PI/2],[3.6,1.65,Math.PI/2],[7.2,1.65,Math.PI/2],[13.2,-5.3,Math.PI/2],[0,-5.2,Math.PI/2],[-8.7,-5.3,Math.PI/2]];
const deskGroups=[];for(const [x,z,r] of deskSpecs){makeDesk(x,z,r,Math.random()>.28);obstacle(x,z,1.28,1.24);}
// partitions and filing cabinets around work bays
for(const [x,z,w,d] of [[-14.4,7.1,.22,1.8],[-5.7,7.1,.22,1.8],[1.5,7.1,.22,1.8],[9.2,7.1,.22,1.8],[-13,3.2,1.5,.18],[-6.6,3.2,1.5,.18],[1.2,3.1,1.5,.18],[8.4,3.1,1.5,.18],[14.8,-4,1.4,.18]]){box(world,x,1.04,z,w,1.9,d,glassMat);box(world,x,1.96,z,w,.07,d,metal);obstacle(x,z,w,d)}
function cabinet(x,z){box(world,x,.78,z,1.05,1.55,.85,mat('#42453e'));box(world,x,.8,z+.44,.87,1.36,.035,metal);for(const y of [.42,.82,1.22])box(world,x,y,z+.47,.3,.025,.025,trimMat,false);obstacle(x,z,1.12,.95)}
cabinet(-14.5,-4.5);cabinet(4.7,-5.5);cabinet(14.4,1.5);cabinet(-14.4,1.7);
// conference table and chairs in eastern meeting room
box(world,12.85,.95,-5.35,4.8,.15,2.05,deskMat);box(world,12.85,1.03,-5.35,4.9,.045,2.15,deskEdge,false);
for(const x of [11.2,14.5])for(const z of [-5.95,-4.75])box(world,x,.46,z,.12,.88,.12,metal);
for(const [x,z] of [[10,-5.35],[15.6,-5.35],[11.1,-7],[14.5,-7]]){box(world,x,.48,z,.65,.13,.65,chairMat);box(world,x,.86,z-.25,.62,.75,.12,chairMat);obstacle(x,z,.76,.8)}
obstacle(12.85,-5.35,2.65,1.25);
// reception counter, copy machine, scattered rubble and planters
box(world,-12.2,1.12,-5.2,4.6,.25,1.05,deskMat);for(const x of [-14,-10.4])box(world,x,.52,-5.2,.12,1.05,.12,metal);obstacle(-12.2,-5.2,4.6,1.1);
box(world,-13.9,.85,-2.8,1.1,1.7,.9,mat('#343934'));box(world,-13.9,1.75,-2.8,.95,.1,.75,trimMat);obstacle(-13.9,-2.8,1.2,1);
function plant(x,z,scale=1){cylinder(world,x,.27,z,.42*scale,.33*scale,.54*scale,mat('#686457'));cylinder(world,x,.56*scale,z,.34*scale,.4*scale,.08,mat('#353d2b'));
for(let i=0;i<7;i++){const a=i*2.4;const stem=new THREE.Mesh(new THREE.CylinderGeometry(.025,.04,.8*scale,6),mat('#4f6740'));stem.position.set(x+Math.cos(a)*.19*scale,.94*scale,z+Math.sin(a)*.19*scale);stem.rotation.z=Math.cos(a)*.55;stem.rotation.x=Math.sin(a)*.5;world.add(stem);const leaf=new THREE.Mesh(new THREE.SphereGeometry(.21*scale,9,6),mat(i%2?'#687f43':'#839451'));leaf.scale.set(1,.4,1.65);leaf.position.set(x+Math.cos(a)*.43*scale,1.11*scale,z+Math.sin(a)*.43*scale);world.add(leaf)}obstacle(x,z,.7*scale,.7*scale)}
plant(-15,10,1.15);plant(15,10,1.05);plant(8.9,-10,.8);plant(-14,-9,.85);
// dead monitor, filing debris, ceiling cables and warm lamps
for(const [x,z] of [[-2,10],[4,10],[-9,-9]]){box(world,x,.16,z,.7,.24,.55,mat('#35382f'));box(world,x+.35,.19,z,.42,.07,.4,paper,false)}
for(const [x,z] of [[-11,-6],[0,-6],[8,-6],[-10,2],[2,2],[12,2]]){cylinder(world,x,2.82,z,.065,.065,.48,mat('#d2b875',.4,{emissive:'#b98746',emissiveIntensity:1.2}),10);const lamp=new THREE.PointLight('#ffd08a',9,4);lamp.position.set(x,2.55,z);world.add(lamp)}
// player, built from simple readable low-poly forms
const player=new THREE.Group();world.add(player);
const bodyMat=mat('#465047'),pantsMat=mat('#333a36'),skinMat=mat('#c29068'),hairMat=mat('#302b27'),bootMat=mat('#242b26'),weaponMat=mat('#252a28',.4,{metalness:.65});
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
const playerRadius=.31;
// Interactive debris targets give shooting clear feedback in this first prototype.
const targets=[];
function makeTarget(x,z){const g=new THREE.Group();g.position.set(x,0,z);world.add(g);box(g,0,.3,0,.6,.6,.55,mat('#4d493e'));box(g,0,.64,0,.66,.08,.6,deskEdge);const t={group:g,x,z,alive:true};targets.push(t);return t}
makeTarget(6.5,6);makeTarget(-2.8,8);makeTarget(9,-8.7);
const combat=createCombat(THREE,{world,player,visual,camera,canvas,obstacles,showMessage});
const keys=new Set();let ammo=12,reserve=48,reloadUntil=0,lastShot=0,shotPulse=0,damageFlash=0;const velocity=new THREE.Vector3();let pointer={x:0,y:0,active:false};const crosshair=document.querySelector('.crosshair');const raycaster=new THREE.Raycaster();const groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-1.12);const aimPoint=new THREE.Vector3(0,0,0);let moveBlend=0,shotsHit=0;
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys.add(k);if(['w','a','s','d',' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='r')reload();if(k==='escape')document.exitPointerLock?.()});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.active=true;crosshair.classList.add('aiming')});canvas.addEventListener('pointerleave',()=>{pointer.active=false;crosshair.classList.remove('aiming')});canvas.addEventListener('click',e=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.active=true;updateAim();shoot()});window.addEventListener('contextmenu',e=>e.preventDefault());
document.querySelector('.pause').addEventListener('click',()=>{const el=document.querySelector('#message');el.textContent='PAUSA · HAZ CLIC PARA CONTINUAR';el.classList.add('show');setTimeout(()=>el.classList.remove('show'),1200)});
document.querySelector('.sound').addEventListener('click',e=>{e.currentTarget.classList.toggle('active');showMessage(e.currentTarget.classList.contains('active')?'AUDIO ACTIVADO':'AUDIO DESACTIVADO')});
function showMessage(text){const el=document.querySelector('#message');el.textContent=text;el.classList.add('show');clearTimeout(showMessage.timer);showMessage.timer=setTimeout(()=>el.classList.remove('show'),1050)}
function reload(){if(reloadUntil>performance.now()||ammo===12||reserve===0)return;reloadUntil=performance.now()+850;showMessage('RECARGANDO…');setTimeout(()=>{const amount=Math.min(12-ammo,reserve);ammo+=amount;reserve-=amount;document.querySelector('#ammo-value').textContent=ammo;document.querySelector('.ammo').innerHTML=`<b id="ammo-value">${ammo}</b><i>/</i> ${String(reserve).padStart(3,'0')} <span class="ammo-dots">● ● ● ●</span>`;showMessage('CARGADOR RECARGADO')},850)}
function shoot(){if(combat.playerState.dead||!pointer.active)return;const now=performance.now();if(now-lastShot<190||now<reloadUntil)return;lastShot=now;if(ammo<=0){showMessage('SIN MUNICIÓN · PULSA R');return}ammo--;document.querySelector('#ammo-value').textContent=ammo;shotPulse=1;
const dir=new THREE.Vector3().subVectors(aimPoint,player.position);dir.y=0;if(dir.lengthSq()<.001)return;dir.normalize();
player.updateMatrixWorld(true);const origin=weapon.localToWorld(new THREE.Vector3(0,0,.3));dir.subVectors(aimPoint,origin).normalize();raycaster.set(origin,dir);raycaster.far=15;combat.shoot(raycaster);}

function updateAim(){
if(!pointer.active||combat.playerState.dead)return;
const rect=canvas.getBoundingClientRect();
crosshair.style.left=`${pointer.x-rect.left}px`;crosshair.style.top=`${pointer.y-rect.top}px`;
const n=new THREE.Vector2((pointer.x-rect.left)/rect.width*2-1,-(pointer.y-rect.top)/rect.height*2+1);
raycaster.setFromCamera(n,camera);
if(!raycaster.ray.intersectPlane(groundPlane,aimPoint))return;
const dx=aimPoint.x-player.position.x,dz=aimPoint.z-player.position.z,distance=Math.hypot(dx,dz);
// Account for the pistol being held to the right of the character's centre.
if(distance>.8)player.rotation.y=Math.atan2(dx,dz)-Math.asin(.35/distance);
}

function canOccupy(x,z){if(combat.zombies.some(e=>!e.dead&&Math.hypot(x-e.group.position.x,z-e.group.position.z)<.65))return false;for(const o of obstacles){const cx=Math.max(o.x-o.w/2,Math.min(x,o.x+o.w/2)),cz=Math.max(o.z-o.d/2,Math.min(z,o.z+o.d/2));const dx=x-cx,dz=z-cz;if(dx*dx+dz*dz<playerRadius*playerRadius)return false}for(const t of targets)if(t.alive&&Math.abs(x-t.x)<.48&&Math.abs(z-t.z)<.48)return false;return true}
const minimap=document.querySelector('#minimap'),ctx=minimap.getContext('2d');function drawMap(){const w=minimap.width,h=minimap.height,sx=w/34,sz=h/25;ctx.clearRect(0,0,w,h);ctx.fillStyle='rgba(10,15,12,.8)';ctx.fillRect(0,0,w,h);ctx.fillStyle='#6b705f';ctx.fillRect(0,0,w,sz*.65);ctx.fillRect(0,h-sz*.65,w,sz*.65);ctx.fillRect(0,0,sx*.65,h);ctx.fillRect(w-sx*.65,0,sx*.65,h);ctx.fillRect(sx*10.4,sz*4.95,sx*.42,sz*6.4);ctx.fillRect(0,sz*4.95,w*.63,sz*.42);ctx.fillRect(0,sz*10.15,w*.63,sz*.42);ctx.fillRect(0,sz*16.25,w*.63,sz*.42);
ctx.strokeStyle='#7c806c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,sz*4.95);ctx.lineTo(sx*10.45,sz*4.95);ctx.moveTo(0,sz*10.15);ctx.lineTo(sx*10.45,sz*10.15);ctx.moveTo(0,sz*16.25);ctx.lineTo(sx*10.45,sz*16.25);ctx.stroke();
ctx.fillStyle='#795f44';for(const [x,z] of deskSpecs){const px=(x+17)*sx,pz=(z+12.5)*sz;ctx.fillRect(px-3,pz-4,6,8)}
ctx.fillStyle='#b67d55';ctx.beginPath();ctx.arc((12.85+17)*sx,(-5.35+12.5)*sz,4,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#d9ed8c';ctx.shadowBlur=10;ctx.shadowColor='#d9ed8c';ctx.beginPath();ctx.arc((player.position.x+17)*sx,(player.position.z+12.5)*sz,4,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;for(const z of combat.zombies){ctx.fillStyle=z.dead?'#68665b':'#df7053';ctx.beginPath();ctx.arc((z.group.position.x+17)*sx,(z.group.position.z+12.5)*sz,3,0,Math.PI*2);ctx.fill()}}
function resize(){const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);renderer.setSize(width,height,false);const aspect=width/height;const frustum=16;camera.left=-frustum*aspect/1.6;camera.right=frustum*aspect/1.6;camera.top=frustum/1.6;camera.bottom=-frustum/1.6;camera.updateProjectionMatrix()}
window.addEventListener('resize',resize);resize();
const clock=new THREE.Clock();let previousFrame=0;
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-previousFrame)/1000,.04);previousFrame=now;updateAim();
const direction=new THREE.Vector3((keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),0,(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0));if(combat.playerState.dead)direction.set(0,0,0);const moving=direction.lengthSq()>0;if(moving)direction.normalize();const speed=(keys.has('shift')?6.2:4.15)*dt;
const nextX=player.position.x+direction.x*speed,nextZ=player.position.z+direction.z*speed;if(canOccupy(nextX,player.position.z))player.position.x=nextX;if(canOccupy(player.position.x,nextZ))player.position.z=nextZ;
moveBlend+=( (moving?1:0)-moveBlend)*Math.min(1,dt*10);const t=performance.now()*.009;if(!combat.playerState.dead)visual.position.y=moving?Math.abs(Math.sin(t*1.5))*.045:Math.sin(t*.55)*.012;
for(const limb of visual.children){if(limb.name==='leftLeg')limb.rotation.x=moving?Math.sin(t)*.42:0;if(limb.name==='rightLeg')limb.rotation.x=moving?-Math.sin(t)*.42:0;if(limb.name==='leftArm')limb.rotation.x=moving?-Math.sin(t)*.25:-.1;if(limb.name==='rightArm')limb.rotation.x=moving?Math.sin(t)*.2:-.2}
shotPulse=Math.max(0,shotPulse-dt*5);weapon.rotation.x=-shotPulse*.35;weapon.position.z=.48-shotPulse*.1;
camera.position.copy(player.position).add(cameraOffset);camera.lookAt(player.position.x,0,player.position.z);updateAim();combat.update(dt);drawMap();renderer.render(scene,camera)}
camera.position.copy(player.position).add(cameraOffset);camera.lookAt(player.position.x,0,player.position.z);drawMap();requestAnimationFrame(animate);renderer.render(scene,camera);document.querySelector('.loading').classList.add('hidden');setTimeout(()=>document.querySelector('.loading').remove(),600);
