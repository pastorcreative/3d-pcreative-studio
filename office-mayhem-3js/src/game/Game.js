import * as THREE from 'three';
import '../style.css';
import {OfficeWorld} from '../world/OfficeWorld.js';
import {createMaterials} from '../world/materials.js';
import {Player} from '../entities/Player.js';
import {GameRenderer} from '../systems/Renderer.js';
import {IsoCamera} from '../systems/IsoCamera.js';
import {Input} from '../systems/Input.js';
import {Minimap} from '../ui/Minimap.js';
import {CombatSystem} from '../systems/CombatSystem.js';

/** Coordinates startup and per-frame order; gameplay systems stay in their own modules. */
export class Game {
  constructor() {
    this.canvas=document.querySelector('#game'); this.renderer=new GameRenderer(this.canvas);
    this.scene=new THREE.Scene(); this.scene.background=new THREE.Color('#171a16'); this.scene.fog=new THREE.FogExp2('#171a16',.018);
    this.cameraRig=new IsoCamera(this.canvas); this.camera=this.cameraRig.camera; this.addLighting();
    this.world=new THREE.Group(); this.scene.add(this.world); this.materials=createMaterials(); this.obstacles=[];
    const kit=this.createWorldKit(); this.office=new OfficeWorld(THREE,this.world,kit);
    this.player=new Player(THREE,this.world,kit); this.addTargets(kit);
    this.healthHud={value:document.querySelector('#health-value-copy'),bar:document.querySelector('#health-bar-copy')};
    this.combat=new CombatSystem(THREE,{world:this.world,player:this.player.group,visual:this.player.visual,camera:this.camera,canvas:this.canvas,obstacles:this.obstacles,showMessage:text=>this.showMessage(text),onPlayerHealth:health=>{this.healthHud.value.textContent=health+'%';this.healthHud.bar.style.width=health+'%'}});
    this.input=new Input(this.canvas,document.querySelector('.crosshair'));
    this.minimap=new Minimap(document.querySelector('#minimap'),this.office.deskSpecs,this.combat);
    this.setupAim(); this.setupHud(); this.lastFrame=0; this.lastShot=0; this.ammo=12; this.reserve=48; this.reloadUntil=0; this.shotPulse=0;
    this.cameraRig.resize(this.renderer); window.addEventListener('resize',()=>this.cameraRig.resize(this.renderer));
  }
  addLighting() {
    this.scene.add(new THREE.HemisphereLight('#d4dfba','#28251f',1.35));
    const key=new THREE.DirectionalLight('#ffe3ae',2.2); key.position.set(-10,24,8); key.castShadow=true; key.shadow.mapSize.set(2048,2048); key.shadow.camera.left=-25; key.shadow.camera.right=25; key.shadow.camera.top=25; key.shadow.camera.bottom=-25; key.shadow.bias=-.00025; this.scene.add(key);
    const fill=new THREE.DirectionalLight('#a8bca0',.8); fill.position.set(8,12,-15); this.scene.add(fill);
  }
  createWorldKit() {
    const box=(parent,x,y,z,w,h,d,material,cast=true,receive=true)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=receive;parent.add(o);return o};
    const cylinder=(parent,x,y,z,r1,r2,h,material,segments=12)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o};
    const pointLight=(x,y,z,color,intensity,distance)=>{const light=new THREE.PointLight(color,intensity,distance,2);light.position.set(x,y,z);light.castShadow=true;this.world.add(light)};
    const mat=(color,roughness=.82,opts={})=>new THREE.MeshStandardMaterial({color,roughness,...opts});
    return {box,cylinder,pointLight,mat,materials:this.materials,obstacles:this.obstacles};
  }
  addTargets({box}) {
    this.targets=[];
    for(const [x,z] of [[6.5,6],[-2.8,8],[9,-8.7]]) {const group=new THREE.Group();group.position.set(x,0,z);this.world.add(group);box(group,0,.3,0,.6,.6,.55,new THREE.MeshStandardMaterial({color:'#4d493e'}));box(group,0,.64,0,.66,.08,.6,this.materials.deskEdge);this.targets.push({group,x,z,alive:true})}
  }
  setupAim() {
    this.raycaster=new THREE.Raycaster(); this.aimPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-1.12); this.aimPoint=new THREE.Vector3();
    this.canvas.addEventListener('click',event=>{this.input.pointer.x=event.clientX;this.input.pointer.y=event.clientY;this.input.pointer.active=true;this.updateAim();this.shoot()});
  }
  setupHud() {
    document.querySelector('.pause').addEventListener('click',()=>this.showMessage('PAUSA · HAZ CLIC PARA CONTINUAR'));
    document.querySelector('.sound').addEventListener('click',event=>{event.currentTarget.classList.toggle('active');this.showMessage(event.currentTarget.classList.contains('active')?'AUDIO ACTIVADO':'AUDIO DESACTIVADO')});
    window.addEventListener('keydown',event=>{if(event.key.toLowerCase()==='r')this.reload();if(event.key==='Escape')document.exitPointerLock?.()});
  }
  showMessage(text) {const message=document.querySelector('#message');message.textContent=text;message.classList.add('show');clearTimeout(this.messageTimer);this.messageTimer=setTimeout(()=>message.classList.remove('show'),1050)}
  updateAim() {
    const pointer=this.input.pointer;if(!pointer.active||this.combat.playerState.dead)return;const rect=this.canvas.getBoundingClientRect();
    this.input.crosshair.style.left=`${pointer.x-rect.left}px`;this.input.crosshair.style.top=`${pointer.y-rect.top}px`;
    this.raycaster.setFromCamera(new THREE.Vector2((pointer.x-rect.left)/rect.width*2-1,-(pointer.y-rect.top)/rect.height*2+1),this.camera);
    if(!this.raycaster.ray.intersectPlane(this.aimPlane,this.aimPoint))return;
    const p=this.player.group.position,dx=this.aimPoint.x-p.x,dz=this.aimPoint.z-p.z,distance=Math.hypot(dx,dz);if(distance>.8)this.player.group.rotation.y=Math.atan2(dx,dz)-Math.asin(.35/distance);
  }
  isBlocked(x,z) {
    if(this.combat.zombies.some(zombie=>!zombie.dead&&Math.hypot(x-zombie.group.position.x,z-zombie.group.position.z)<.65))return true;
    for(const o of this.obstacles){const cx=Math.max(o.x-o.w/2,Math.min(x,o.x+o.w/2)),cz=Math.max(o.z-o.d/2,Math.min(z,o.z+o.d/2));if((x-cx)**2+(z-cz)**2<this.player.radius**2)return true}
    return this.targets.some(target=>target.alive&&Math.abs(x-target.x)<.48&&Math.abs(z-target.z)<.48);
  }
  shoot() {
    if(this.combat.playerState.dead||!this.input.pointer.active)return;const now=performance.now();if(now-this.lastShot<190||now<this.reloadUntil)return;this.lastShot=now;
    if(!this.ammo){this.showMessage('SIN MUNICIÓN · PULSA R');return}this.ammo--;document.querySelector('#ammo-value').textContent=this.ammo;this.shotPulse=1;
    this.player.group.updateMatrixWorld(true);const origin=this.player.weapon.localToWorld(new THREE.Vector3(0,0,.3)),direction=this.aimPoint.clone().sub(origin).normalize();this.raycaster.set(origin,direction);this.raycaster.far=15;this.combat.shoot(this.raycaster);
  }
  reload() {
    if(this.reloadUntil>performance.now()||this.ammo===12||this.reserve===0)return;this.reloadUntil=performance.now()+850;this.showMessage('RECARGANDO…');
    setTimeout(()=>{const amount=Math.min(12-this.ammo,this.reserve);this.ammo+=amount;this.reserve-=amount;document.querySelector('.ammo').innerHTML=`<b id="ammo-value">${this.ammo}</b><i>/</i> ${String(this.reserve).padStart(3,'0')} <span class="ammo-dots">● ● ● ●</span>`;this.showMessage('CARGADOR RECARGADO')},850);
  }
  move(dt,time) {
    const axis=this.input.movement,direction=new THREE.Vector3(axis.x,0,axis.z);if(this.combat.playerState.dead)direction.set(0,0,0);const moving=direction.lengthSq()>0;if(moving)direction.normalize();
    const speed=(axis.running?6.2:4.15)*dt,p=this.player.group.position,nx=p.x+direction.x*speed,nz=p.z+direction.z*speed;if(!this.isBlocked(nx,p.z))p.x=nx;if(!this.isBlocked(p.x,nz))p.z=nz;
    if(!this.combat.playerState.dead)this.player.visual.position.y=moving?Math.abs(Math.sin(time*.0135))*.045:Math.sin(time*.0005)*.012;
    for(const limb of this.player.limbs)limb.rotation.x=moving?Math.sin(time*.009)*(limb.name==='leftLeg'||limb.name==='rightLeg'?.42:.22):0;
    this.shotPulse=Math.max(0,this.shotPulse-dt*5);this.player.weapon.rotation.x=-this.shotPulse*.35;this.player.weapon.position.z=.48-this.shotPulse*.1;
  }
  start() {requestAnimationFrame(time=>this.frame(time));document.querySelector('.loading').classList.add('hidden');setTimeout(()=>document.querySelector('.loading')?.remove(),600)}
  frame(time) {requestAnimationFrame(next=>this.frame(next));const dt=Math.min((time-this.lastFrame)/1000,.04);this.lastFrame=time;this.move(dt,time);this.cameraRig.follow(this.player.group);this.updateAim();this.combat.update(dt);this.minimap.draw(this.player.group);this.renderer.render(this.scene,this.camera)}
}
