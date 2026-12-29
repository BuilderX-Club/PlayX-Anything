"""Build the minimal metric reference file from an OpenStreetMap XML extract.
Use map?bbox=106.566,29.554,106.584,29.578, recorded 2026-12-29.
Deliberately exclude personal, full address and changeset metadata.
Data © OpenStreetMap contributors, ODbL 1.0. See https://www.openstreetmap.org/copyright
"""
import json,sys,math,xml.etree.ElementTree as ET
doc=ET.parse(sys.argv[1])
nodes={n.get("id"):(float(n.get("lon")),float(n.get("lat"))) for n in doc.findall("node")}
ways={e.get('id'):([j.get('ref') for j in e.findall('nd')],{t.get('k'):t.get('v') for t in e.findall('tag')}) for e in doc.findall('way')}
lon,lat=nodes[ways['345984427'][0][0]]
meter=math.pi*6371008.8/180
def xy(i):
 x,y=nodes[i];return [round((x-lon)*meter*math.cos(math.radians(lat)),2),round((lat-y)*meter,2)]
def pts(i):return list(map(xy,ways[i][0]))
keys=["345984427","831047009","672167671","672167683","1564776522","939578294","486221629","1257167362"]
data=dict(credit="© OpenStreetMap contributors · https://www.openstreetmap.org/copyright · ODbL 1.0",origin=[lon,lat],axes="metres east and south, local equirectangular",ways={i:pts(i) for i in keys},buildings=[])
for k,(ids,t) in ways.items():
 if not t.get('building') or k in keys:continue
 points=pts(k)[:-1]
 if len(points)<3:continue
 x,z=[sum(a)/len(points) for a in zip(*points)]
 w,d=[max(a)-min(a) for a in zip(*points)]
 if not (-1560<x<1410 and -870<z<2040 and 9<max(w,d)<155):continue
 try:h=float(t.get('height',0)) or float(t.get('building:levels',0))*3.25
 except:h=0
 data["buildings"].append([round(a) for a in [x,z,w,d,h]])
with open('geo.json','w') as f:json.dump(data,f,separators=(',',':'),ensure_ascii=False)
print(len(data["buildings"]),sum(1 for p in data["buildings"] if p[-1]>0))
