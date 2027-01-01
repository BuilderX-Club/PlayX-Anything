# Builds the traveller from CC0 parts. Runs in Blender 5.x without a window.
# Put the pictures that Male_Ranger.gltf names beside it, then:
#   blender -b --factory-startup -P build.py -- Male_Ranger.gltf UAL1_Standard.glb fumiriya.vrm <new-folder>
# Then, outside Blender, to make the file a quarter smaller:
#   npx @gltf-transform/cli@4.5.1 resample traveller.glb a.glb && npx @gltf-transform/cli@4.5.1 quantize a.glb traveller.glb
# Where each part comes from, and its checksum, is in NOTICE.md. The climb, the glide, the
# colours and the mark on the cheek are made here. Cloak, scarf and leaves are in hero.ts.
import bpy, bmesh, sys, os, math, json, shutil, struct, tempfile
import numpy as np
from mathutils import Vector, Matrix, Quaternion
OUTFIT,CLIPS,VRM,DEST=map(os.path.abspath,sys.argv[sys.argv.index('--')+1:])
os.makedirs(DEST)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; S.render.fps=24
def load(p):
    old=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); return [o for o in bpy.data.objects if o not in old]
def drop(o): bpy.data.objects.remove(o,do_unlink=True)
def only(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
def pixels(img):
    # Blender stays silent about a picture it cannot find.
    if not img.has_data and not img.size[0] or img.size[0]<64: raise SystemExit('Missing picture: '+img.filepath)
    a=np.empty(len(img.pixels),np.float32); img.pixels.foreach_get(a); return a.reshape(img.size[1],img.size[0],4)
def image(name,a):
    im=bpy.data.images.new(name,a.shape[1],a.shape[0],alpha=True); im.pixels.foreach_set(a.astype(np.float32).ravel()); im.pack(); return im
def shrink(a,w,h):
    H,W=a.shape[:2]; return a[:H//h*h,:W//w*w].reshape(h,H//h,w,W//w,4).mean((1,3))
def rgb(web): return np.array([int(web[i:i+2],16)/255 for i in (1,3,5)],np.float32)
def texture(m): return next(n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and any(l.to_socket.name=='Base Color' for l in n.outputs[0].links) or n.type=='TEX_IMAGE' and n.image)

# --- the outfit
got=load(OUTFIT); arm=next(o for o in got if o.type=='ARMATURE'); arm.name='Traveller'
parts={}
for o in got:
    if o.type!='MESH': continue
    key=o.name.replace('Male_Ranger_','')
    if key.startswith(('Acc_','Head_','Ico')): drop(o)
    else: parts[key]=o
def rip(o,keep):
    # Keep only the faces whose material passes.
    b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b,geom=[f for f in b.faces if not keep(o.data.materials[f.material_index].name)],context='FACES'); b.to_mesh(o.data); b.free()
sleeves=parts.pop('Arms'); hands=sleeves.copy(); hands.data=sleeves.data.copy(); S.collection.objects.link(hands)
rip(sleeves,lambda n:'Ranger' in n); rip(hands,lambda n:'Regular' in n); parts['Arms']=sleeves
for key,share in {'Feet_Boots':.3,'Arms_Bracer':.35,'Body_Belt_1':.5,'Body_Belt_2':.5,'Arms':.8}.items():
    o=parts[key]; only(o); d=o.modifiers.new('d','DECIMATE'); d.ratio=share; bpy.ops.object.modifier_move_to_index(modifier='d',index=0); bpy.ops.object.modifier_apply(modifier='d')
base=shrink(pixels(bpy.data.images['T_Ranger_BaseColor']),1024,1024)
# Dye the cloth of each part. Leather and metal keep their own colour.
def cover(o,n):
    hit=np.zeros((n,n),bool); me=o.data; me.calc_loop_triangles(); uv=me.uv_layers[0].data
    for t in me.loop_triangles:
        p=np.array([uv[i].uv for i in t.loops])*n-.5; lo=np.floor(p.min(0)).astype(int)-2; hi=np.ceil(p.max(0)).astype(int)+2
        lo=lo.clip(0,n-1);hi=hi.clip(0,n-1); xs,ys=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1))
        d=(p[1,0]-p[0,0])*(p[2,1]-p[0,1])-(p[2,0]-p[0,0])*(p[1,1]-p[0,1])
        if abs(d)<1e-9: continue
        a=((xs-p[0,0])*(p[2,1]-p[0,1])-(p[2,0]-p[0,0])*(ys-p[0,1]))/d; b=((p[1,0]-p[0,0])*(ys-p[0,1])-(xs-p[0,0])*(p[1,1]-p[0,1]))/d
        m=2/math.sqrt(abs(d))+.02; hit[ys[(a>-m)&(b>-m)&(a+b<1+m)],xs[(a>-m)&(b>-m)&(a+b<1+m)]]=True
    return hit
N=base.shape[0]; out=base.copy(); R,G,B=base[...,0],base[...,1],base[...,2]
green=np.clip((G-np.maximum(R,B)*1.02)/np.maximum(G,.02)*6,0,1)
for keys,web,gain in ((('Body','Body_Belt_1','Body_Belt_2'),'#efe3c8',1.0),(('Arms','Arms_Bracer'),'#e7d6b4',1.0),(('Legs','Feet_Boots'),'#3f6a78',1.0)):
    hit=np.zeros((N,N),bool)
    for k in keys: hit|=cover(parts[k],N)
    sel=hit&(green>.3); mid=np.median(G[sel]); print('DYE',keys,sel.mean().round(3),round(float(mid),3))
    lum=np.clip((G/mid)**.55,.45,1.18)[...,None]*rgb(web)
    w=(green*hit)[...,None]; out[...,:3]=out[...,:3]*(1-w)+lum*w
# Leather a little lighter and cleaner, as painted.
w=(1-green)[...,None]; out[...,:3]=out[...,:3]*(1-w)+np.clip(out[...,:3]**.78*1.12,0,1)*w; out[...,3]=1
cloth_img=image('cloth',shrink(out,1024,1024))

# --- the head
# A .vrm is a .glb by another name.
with tempfile.TemporaryDirectory() as tmp: got=load(shutil.copy(VRM,os.path.join(tmp,'head.glb')))
va=next(o for o in got if o.type=='ARMATURE')
j=json.loads((lambda b:b[20:20+struct.unpack('<I',b[12:16])[0]])(open(VRM,'rb').read()))
blink=next(g for g in j['extensions']['VRM']['blendShapeMaster']['blendShapeGroups'] if g['presetName']=='blink')['binds'][0]['index']
face=next(o for o in got if o.name.startswith('Face')); body=next(o for o in got if o.name.startswith('Body')); hair=next(o for o in got if o.name.startswith('Hair001'))
SCALE=1.17
neck=arm.data.bones['neck_01'].head_local
M=Matrix.Translation(neck+Vector((0,-.012,-.012)))@Matrix.Scale(SCALE,4)@Matrix.Rotation(math.pi,4,'Z')@Matrix.Translation(-va.data.bones['J_Bip_C_Neck'].head_local)
skull=M@(va.data.bones['J_Bip_C_Head'].head_local+Vector((0,.005,.085)))
names={g.index:g.name for g in body.vertex_groups}
b=bmesh.new(); b.from_mesh(body.data); dl=b.verts.layers.deform.active
def is_neck(f):
    if 'SKIN' not in body.data.materials[f.material_index].name: return False
    c=f.calc_center_median(); return c.z>1.5 and abs(c.x)<.1
bmesh.ops.delete(b,geom=[f for f in b.faces if not is_neck(f)],context='FACES'); b.to_mesh(body.data); b.free()
wneck=[{names[g.group]:g.weight for g in v.groups} for v in body.data.vertices]
keep={f'target_{blink}'}
for k in list(face.data.shape_keys.key_blocks)[::-1]:
    if k.name not in keep and k.name!='Basis': face.shape_key_remove(k)
face.data.shape_keys.key_blocks[-1].name='blink'
for o in (face,body,hair):
    o.modifiers.clear(); w=o.matrix_world.copy(); o.parent=None; o.matrix_world=Matrix.Identity(4); o.data.transform(M@w,shape_keys=True); o.vertex_groups.clear()
    for g in ('Head','neck_01','spine_03'): o.vertex_groups.new(name=g)
    for v in o.data.vertices:
        if o is not body: o.vertex_groups['Head'].add([v.index],1,'REPLACE')
        else:
            q=wneck[v.index]; h=q.get('J_Bip_C_Head',0); n=q.get('J_Bip_C_Neck',0); r=max(0,1-h-n)
            for g,x in (('Head',h),('neck_01',n),('spine_03',r)):
                if x>0: o.vertex_groups[g].add([v.index],x,'REPLACE')
only(hair); d=hair.modifiers.new('d','DECIMATE'); d.ratio=.27; bpy.ops.object.modifier_apply(modifier='d')

# One sheet for everything of the head and hands.
sheet=np.zeros((1024,1024,4),np.float32); skin=rgb('#f6cfae')
def tint(a,web,power=1): a=a.copy(); a[...,:3]=a[...,:3]**power*rgb(web); return a
def iris(a,web):
    a=a.copy(); g=a[...,:3].max(-1,keepdims=True); a[...,:3]=np.clip(rgb(web)*(.18+1.15*g)+np.clip(g-.8,0,1),0,1); return a
I=lambda n:pixels(bpy.data.images[n])
tiles={}
def put(name,a,x,y,w,h):
    sheet[y:y+h,x:x+w]=shrink(a,w,h); tiles[name]=(x,y,w,h)
f=I('M00_000_Face_00').copy(); warm=np.median(f[300:700,300:700,:3],(0,1)); f[...,:3]=np.clip(f[...,:3]*(skin/warm),0,1)
def on_face(x,z):
    # The spot of the sheet under a point of the face, seen from the front.
    me=face.data; uv=me.uv_layers[0].data; best=None
    for p in me.polygons:
        if 'Face_00_SKIN' not in me.materials[p.material_index].name: continue
        q=[me.vertices[i].co for i in p.vertices]
        a,b,c=q; d=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z)
        if abs(d)<1e-12: continue
        u=((x-a.x)*(c.z-a.z)-(c.x-a.x)*(z-a.z))/d; v=((b.x-a.x)*(z-a.z)-(x-a.x)*(b.z-a.z))/d
        if u<0 or v<0 or u+v>1: continue
        y=a.y+(b.y-a.y)*u+(c.y-a.y)*v
        if best is None or y<best[0]: k=[uv[i].uv for i in p.loop_indices]; best=(y,k[0]*(1-u-v)+k[1]*u+k[2]*v)
    return best[1]
H=f.shape[0]; yy,xx=np.mgrid[0:H,0:H]
for (x0,z0),(x1,z1),thick in (((.050,-.018),(.071,.000),7),((.046,-.030),(.066,-.014),6)):
    for t in np.linspace(0,1,40):
        p=on_face(skull.x+x0+(x1-x0)*t,skull.z-.045+z0+(z1-z0)*t); w=thick*math.sin(math.pi*min(1,t*.9+.05))**.7
        near=np.clip(w+.5-np.hypot(xx-p[0]*H,yy-p[1]*H),0,1)[...,None]; f[...,:3]=f[...,:3]*(1-near)+rgb('#4f9a58')*near
put('Face_00_SKIN',f,0,512,512,512)
def hairpaint(n,web):
    a=I(n).copy(); g=a[...,:3].mean(-1); g=(g-np.percentile(g,2))/(np.percentile(g,98)-np.percentile(g,2)); g=g.clip(0,1)[...,None]
    a[...,:3]=rgb(web)*(.62+.5*g); a[...,3]=1; return a
put('HAIR_01',hairpaint('F00_000_Hair_00_01','#8a5632'),512,512,256,512); put('HAIR_02',hairpaint('F00_000_Hair_00_02','#6f4327'),768,512,256,512)
put('FaceMouth',I('M00_000_FaceMouth_00'),0,256,256,256)
h=shrink(pixels(bpy.data.images['T_Regular_Male_Dark_BaseColor']),1024,1024); x0,x1,y0,y1=int(.5*1024),int(.75*1024),int(.68*1024),1024
h=np.pad(h[y0:y1,x0:x1],((0,(-(y1-y0))%256),(0,0),(0,0)),'edge'); warm=np.median(h[...,:3],(0,1)); h[...,:3]=np.clip((h[...,:3]/warm)**.55*skin,0,1); h[...,3]=1; put('Regular_Male',h,256,256,256,256); HAND=(.5,.68,.25,h.shape[0]/1024)
for i,(n,t) in enumerate((('EyeWhite','#ffffff'),('EyeIris','#58b56b'),('EyeHighlight','#ffffff'))):
    put(n,(iris if n=='EyeIris' else tint)(I('M00_000_'+n+'_00'),t),512+256*(i%2),384-128*(i//2),256,128)
put('FaceBrow',tint(I('M00_000_FaceBrow_00'),'#5a3520'),0,128,512,128); put('FaceEyelash',tint(I('M00_000_FaceEyelash_00'),'#3a2018'),512,128,512,128); put('FaceEyeline',tint(I('M00_000_FaceEyeline_00'),'#3a2018'),0,0,512,128)
sheet[0:64,960:1024]=(*skin,1); tiles['Body_00_SKIN']=(976,16,32,32)
head_img=image('head',sheet)
def remap(o):
    uv=o.data.uv_layers[0].data
    for p in o.data.polygons:
        n=o.data.materials[p.material_index].name; key=next((k for k in tiles if k in n),None)
        if key is None: print('NO TILE',n); continue
        x,y,w,h=tiles[key]
        for i in p.loop_indices:
            a,c=uv[i].uv
            if key=='Regular_Male': a=(a-HAND[0])/HAND[2]; c=(c-HAND[1])/HAND[3]
            uv[i].uv=((x+1+min(1,max(0,a))*(w-2))/1024,(y+1+min(1,max(0,c))*(h-2))/1024)
b=bmesh.new(); b.from_mesh(face.data); bmesh.ops.delete(b,geom=[f for f in b.faces if 'EyeExtra' in face.data.materials[f.material_index].name],context='FACES'); b.to_mesh(face.data); b.free()
for o in (face,body,hands,hair): remap(o)

def material(name,img,clip=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); i=t.nodes.new('ShaderNodeTexImage'); i.image=img; t.links.new(i.outputs[0],p.inputs['Base Color'])
    if clip: t.links.new(i.outputs[1],p.inputs['Alpha']); 
    p.inputs['Roughness'].default_value=1; return m
mats={'cloth':material('cloth',cloth_img),'skin':material('skin',head_img,True),'hair':material('hair',head_img)}
def settle(list_,name):
    for o in list_:
        for uv in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(uv)
        o.data.uv_layers[0].name='UVMap'
        for c in list(o.data.color_attributes): o.data.color_attributes.remove(c)
        o.data.materials.clear(); o.data.materials.append(mats[name])
        for p in o.data.polygons: p.material_index=0
    bpy.ops.object.select_all(action='DESELECT')
    for o in list_: o.select_set(True)
    bpy.context.view_layer.objects.active=list_[0]
    if len(list_)>1: bpy.ops.object.join()
    o=list_[0]; o.name=o.data.name=name; w=o.matrix_world.copy(); o.parent=arm; o.matrix_world=w
    if not any(m.type=='ARMATURE' for m in o.modifiers): o.modifiers.new('a','ARMATURE').object=arm
    for m in o.modifiers: m.object=arm
    return o
# Light falls on a face and hair as on one smooth form, so no broken shadows cross them.
def smooth(o,centre,squash,share,only_=lambda v:True):
    me=o.data; n=[v.normal.copy() for v in me.vertices]; own=[Vector() for _ in me.vertices]
    for l,c in zip(me.loops,me.corner_normals): own[l.vertex_index]+=c.vector
    for v in me.vertices:
        a=own[v.index].normalized() if own[v.index].length else v.normal
        if only_(v): r=(v.co-centre); r=Vector((r.x/squash[0],r.y/squash[1],r.z/squash[2])).normalized(); a=a.lerp(r,share).normalized()
        n[v.index]=a
    me.normals_split_custom_set_from_vertices(n)
nface=len(face.data.vertices)
smooth(face,skull+Vector((0,.03,-.02)),(1,1.1,1.25),.85); smooth(hair,skull,(1,1,1.1),.6)
cloth=settle(list(parts.values()),'cloth'); skinm=settle([face,body,hands],'skin'); hairm=settle([hair],'hair')
for o in list(bpy.data.objects):
    if o not in (arm,cloth,skinm,hairm): drop(o)
for o in (cloth,skinm,hairm): print('PART',o.name,sum(len(p.vertices)-2 for p in o.data.polygons),len(o.data.vertices))

# --- clips
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
for pb in arm.pose.bones: pb.rotation_mode='QUATERNION'
def clear():
    for pb in arm.pose.bones: pb.matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()
def snap(): return {pb.name:(pb.matrix_basis.to_quaternion(),pb.matrix_basis.to_translation()) for pb in arm.pose.bones}
clips={}
def borrow(file,wanted):
    got=load(file); src=next(o for o in got if o.type=='ARMATURE')
    for name,(act,step) in wanted.items():
        a=bpy.data.actions[act]; src.animation_data_create(); src.animation_data.action=a; src.animation_data.action_slot=a.slots[0]
        f0,f1=map(int,a.frame_range); rows=[]
        for f in range(f0,f1+1,step):
            S.frame_set(f); rows.append((f-f0,{pb.name:(pb.matrix_basis.to_quaternion(),pb.matrix_basis.to_translation()) for pb in src.pose.bones}))
        clips[name]=rows
    for o in got: drop(o)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
borrow(CLIPS,{'idle':('Idle_Loop',4),'walk':('Walk_Loop',2),'jog':('Jog_Fwd_Loop',1),'sprint':('Sprint_Loop',1),'air':('Jump_Loop',6),'land':('Jump_Land',2)})
relaxed=clips['idle'][0][1]

# Two-bone reach. Both bones turn in the plane of the bend, so joints fold like hinges.
def frame(d,h): d=d.normalized(); h=(h-d*h.dot(d)).normalized(); k=d.cross(h); return Matrix((d,h,k)).transposed()
def turn(pb,rot):
    m=(rot@pb.bone.matrix_local.to_3x3()).to_4x4(); m.translation=pb.head; pb.matrix=m; bpy.context.view_layer.update()
def reach(a,b,end,pole,d0,h0):
    A,B=arm.pose.bones[a],arm.pose.bones[b]; la,lb=A.bone.length,(B.bone.head_local-arm.data.bones[END[b]].head_local).length
    la=(A.bone.head_local-B.bone.head_local).length; p=A.head.copy(); v=end-p; L=min(v.length,(la+lb)*.995); v=v.normalized()
    x=(la*la-lb*lb+L*L)/(2*L); y=math.sqrt(max(0,la*la-x*x)); q=(pole-v*pole.dot(v)).normalized()
    e=p+v*x+q*y; t=p+v*L; h=(e-p).cross(t-e)
    R=frame(e-p,h)@frame(d0,h0).transposed(); turn(A,R); R=frame(t-e,h)@frame(d0,h0).transposed(); turn(B,R)
END={'lowerarm_l':'hand_l','lowerarm_r':'hand_r','calf_l':'foot_l','calf_r':'foot_r'}
X,Y,Z=Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1))
palm={'l':Matrix((Z,X,Y)).transposed(),'r':Matrix((-Z,-X,Y)).transposed()}
def fingers(power):
    for n,(q,t) in relaxed.items():
        if any(k in n for k in ('index','middle','ring','pinky','thumb')):
            ax,an=q.to_axis_angle(); arm.pose.bones[n].matrix_basis=Quaternion(ax,min(1.5,an*(power if 'thumb' not in n else 1.2))).to_matrix().to_4x4()
def body(loc,rot,twist=0,nod=0,bendx=0):
    pb=arm.pose.bones['pelvis']; m=(rot@pb.bone.matrix_local.to_3x3()).to_4x4(); m.translation=pb.bone.head_local+loc; pb.matrix=m; bpy.context.view_layer.update()
    for n in ('spine_01','spine_02','spine_03'):
        pb=arm.pose.bones[n]; turn(pb,Matrix.Rotation(0,3,'X')@(pb.parent.matrix.to_3x3()@pb.parent.bone.matrix_local.to_3x3().inverted())@Matrix.Rotation(twist/3,3,'Z')@Matrix.Rotation(bendx/3,3,'X'))
    pb=arm.pose.bones['Head']; turn(pb,(pb.parent.matrix.to_3x3()@pb.parent.bone.matrix_local.to_3x3().inverted())@Matrix.Rotation(nod,3,'X'))
side=lambda s:1 if s=='l' else -1
def limbs(hand,foot,toe):
    for s in 'lr':
        k=side(s)
        # The shoulder rises with the hand.
        cl=arm.pose.bones['clavicle_'+s]; lift=max(0,hand[s].z-1.45)*.75; turn(cl,(cl.parent.matrix.to_3x3()@cl.parent.bone.matrix_local.to_3x3().inverted())@Matrix.Rotation(-k*lift,3,'Y'))
        reach('upperarm_'+s,'lowerarm_'+s,hand[s],Vector((k*.9,.25,-.55)),X*k,Z*-k)
        h=arm.pose.bones['hand_'+s]; turn(h,Matrix.Rotation(-.25,3,'X')@palm[s])
        reach('thigh_'+s,'calf_'+s,foot[s],Vector((k*.55,-1,.1)),-Z,X*-1)
        f=arm.pose.bones['foot_'+s]; turn(f,Matrix.Rotation(k*.25,3,'Z')@Matrix.Rotation(toe,3,'X'))
ease=lambda t:t*t*(3-2*t)
def saw(p,hold=.62):
    # 1 at the top, 0 at the bottom: a hold sinks steadily, then the limb swings back up.
    p%=1; return (1-p/hold,0) if p<hold else (ease((p-hold)/(1-hold)),math.sin(math.pi*(p-hold)/(1-hold)))
CYCLE=24; rows=[]
for f in range(CYCLE+1):
    clear(); fingers(2.6); p=f/CYCLE; w=math.sin(2*math.pi*p)
    hand,foot={},{}
    for s,o in (('l',0),('r',.5)):
        k=side(s); z,off=saw(p+o); hand[s]=Vector((k*.235,-.40+off*.10,1.34+.66*z))
        z,off=saw(p+o+.5+.06); foot[s]=Vector((k*.165,-.27+off*.10,.20+.42*z))
    body(Vector((-.045*w,-.02,.02+.015*math.cos(4*math.pi*p))),Matrix.Rotation(.10*w,3,'Y')@Matrix.Rotation(-.06,3,'X'),twist=-.22*w,nod=-.30)
    limbs(hand,foot,-.35); rows.append((f,snap()))
clips['climb']=rows; rows=[]
for f in range(0,49,3):
    clear(); fingers(3.2); p=f/48*2*math.pi; w=math.sin(p)
    body(Vector((.02*w,0,.0)),Matrix.Rotation(.05*w,3,'Y'),twist=.05*w,nod=-.12,bendx=-.12)
    hand={s:Vector((side(s)*.24,-.06,2.07)) for s in 'lr'}
    foot={s:Vector((side(s)*.10,.34+.05*math.sin(p+side(s)*.9),.17+.03*math.cos(p+side(s)))) for s in 'lr'}
    limbs(hand,foot,.75); rows.append((f,snap()))
clips['glide']=rows
clear(); arm.animation_data_create()
for name,rows in clips.items():
    a=bpy.data.actions.new(name); arm.animation_data.action=a; last={}
    for f,pose in rows:
        for n,(q,t) in pose.items():
            pb=arm.pose.bones.get(n)
            if not pb: continue
            if n in last and last[n].dot(q)<0: q=-q
            last[n]=q; pb.rotation_quaternion=q; pb.keyframe_insert('rotation_quaternion',frame=f,group=n)
            if n in('pelvis','root'): pb.location=t; pb.keyframe_insert('location',frame=f,group=n)
    a.use_fake_user=True
arm.animation_data.action=None; clear()
bpy.ops.object.select_all(action='SELECT')
S.render.image_settings.file_format='WEBP'; S.render.image_settings.quality=86; S.view_settings.view_transform='Standard'
for im,n,mode in ((cloth_img,'cloth','RGB'),(head_img,'head','RGBA')):
    im.filepath_raw=os.path.join(DEST,n+'.webp'); im.file_format='WEBP'; im.save(quality=86)
bpy.ops.export_scene.gltf(filepath=os.path.join(DEST,'traveller.glb'),export_format='GLB',export_image_format='NONE',export_animation_mode='ACTIONS',export_force_sampling=False,export_optimize_animation_size=True,export_morph=True,export_morph_normal=False,export_tangents=False,export_yup=True,export_def_bones=False)
import os; print('OUT',os.path.getsize(os.path.join(DEST,'traveller.glb')))
