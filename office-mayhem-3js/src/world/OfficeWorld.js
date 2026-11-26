// Builds the office meshes and its collision rectangles.
export class OfficeWorld {
  constructor(THREE, world, kit) {
    this.THREE=THREE; this.world=world;
    const {box,cylinder,pointLight,mat,materials,obstacles}=kit;
    const {floorMat,wallMat,darkWall,trimMat,deskMat,deskEdge,metal,chairMat,fabric,paper,screen,glassMat}=materials;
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

    this.deskSpecs=deskSpecs;
    this.obstacles=obstacles;
  }
}
