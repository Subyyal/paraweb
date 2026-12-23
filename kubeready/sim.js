/* KubeReady static simulator: JS port of app/simulator (cluster, kubectl subset, checkers, teaching). */
(function(){
"use strict";
let ipC=2,podIpC=10;
const key=(ns,n)=>ns+"/"+n;
function newCluster(){
 const c={namespaces:["default","kube-system","kube-public","kube-node-lease"],current_namespace:"default",
 nodes:{node01:{name:"node01",status:"Ready",roles:"control-plane",labels:{"kubernetes.io/hostname":"node01",disk:"ssd"},taints:[],unschedulable:false},
        node02:{name:"node02",status:"Ready",roles:"<none>",labels:{"kubernetes.io/hostname":"node02"},taints:[],unschedulable:false}},
 pods:{},deployments:{},services:{},configmaps:{},secrets:{},daemonsets:{},roles:{},rolebindings:{},logs:{}};
 addService(c,"kube-system","kube-dns","ClusterIP",53,53,{"k8s-app":"kube-dns"},"10.96.0.10");
 addPod(c,"kube-system","coredns-7db6d8ff4d-x2abc",{image:"coredns:1.11.1",labels:{"k8s-app":"kube-dns"},node:"node01",owner:"ReplicaSet/coredns"});
 addPod(c,"kube-system","etcd-node01",{image:"etcd:3.5.12",labels:{component:"etcd"},node:"node01",owner:"StaticPod"});
 addPod(c,"kube-system","kube-apiserver-node01",{image:"kube-apiserver:v1.30.0",labels:{component:"kube-apiserver"},node:"node01",owner:"StaticPod"});
 addPod(c,"default","static-web-node01",{image:"nginx:1.25",labels:{app:"static-web"},node:"node01",owner:"StaticPod",annotations:{"kubernetes.io/config.source":"file"}});
 c.logs["kube-system/coredns-7db6d8ff4d-x2abc"]="[INFO] plugin/reload: Running configuration MD5 = db76d090a271b79e2...\n[INFO] CoreDNS-1.11.1 linux/amd64, go1.21\n[INFO] 10.96.0.10:53 - ready";
 c.logs["default/static-web-node01"]="nginx: worker process started\n10.244.1.2 - - GET / 200";
 c.roles["default/demo-viewer"]={name:"demo-viewer",rules:[{verbs:["get","list"],resources:["pods"]}]};
 c.rolebindings["default/demo-viewer-binding"]={name:"demo-viewer-binding",role:"demo-viewer",subjects:["demo"]};
 return c;
}
function addPod(c,ns,name,o){o=o||{};let node=o.node;
 if(!node){const ready=Object.values(c.nodes).filter(n=>!n.unschedulable&&!n.taints.length);
  node=(ready[0]||Object.values(c.nodes)[0]).name;
  if(o.node_selector)for(const n of Object.values(c.nodes))if(Object.entries(o.node_selector).every(([k,v])=>n.labels[k]===v)){node=n.name;break;}}
 const pod={name,namespace:ns,image:o.image||"nginx",labels:o.labels||{},node,status:"Running",ready:"1/1",restarts:0,ip:"10.244.1."+(podIpC++),owner:o.owner||"",annotations:o.annotations||{},resources:o.resources||{},node_selector:o.node_selector||{}};
 c.pods[key(ns,name)]=pod;return pod;}
function addService(c,ns,name,type,port,target,selector,ip){
 const svc={name,namespace:ns,type,port,target_port:target,selector:selector||{},cluster_ip:ip||("10.96.0."+(ipC++)),external_ip:type==="ClusterIP"?"<none>":"<pending>",node_port:type==="NodePort"?30080+Math.abs([...name].reduce((a,ch)=>a+ch.charCodeAt(0),0))%1000:null};
 c.services[key(ns,name)]=svc;return svc;}
function syncDep(c,dep){let owned=Object.values(c.pods).filter(p=>p.namespace===dep.namespace&&p.owner==="Deployment/"+dep.name).sort((a,b)=>a.name.localeCompare(b.name));
 while(owned.length>dep.replicas){const v=owned.pop();delete c.pods[key(v.namespace,v.name)];}
 let idx=owned.length;
 while(owned.length<dep.replicas){idx++;const suf=String(10000+((dep.name.length*7919+idx*104729)%90000));
  owned.push(addPod(c,dep.namespace,dep.name+"-rs"+suf.slice(0,4)+"-"+suf,{image:dep.image,labels:Object.assign({},dep.labels),owner:"Deployment/"+dep.name,resources:dep.resources}));}
 owned.forEach(p=>{p.image=dep.image;p.resources=dep.resources;});}
function addDep(c,ns,name,image,replicas,labels,resources){const dep={name,namespace:ns,image,replicas:replicas==null?1:replicas,labels:labels||{app:name},resources:resources||{},revision:1,history:[image]};
 c.deployments[key(ns,name)]=dep;syncDep(c,dep);return dep;}
function addDS(c,ns,name,image){const ds={name,namespace:ns,image,desired:2,ready:2};c.daemonsets[key(ns,name)]=ds;
 Object.keys(c.nodes).forEach(n=>addPod(c,ns,name+"-"+n.slice(-2)+"x",{image,labels:{app:name},node:n,owner:"DaemonSet/"+name}));return ds;}
function canI(c,verb,resource,subject,ns){for(const[k,b]of Object.entries(c.rolebindings)){const bns=k.split("/")[0];
 if(bns!==ns||!b.subjects.includes(subject))continue;const role=c.roles[key(bns,b.role)];if(!role)continue;
 for(const r of role.rules)if((r.verbs.includes(verb)||r.verbs.includes("*"))&&(r.resources.includes(resource)||r.resources.includes("*")))return true;}return false;}

/* ---- kubectl subset ---- */
function parseArgs(parts){const pos=[],flags={};for(let i=0;i<parts.length;i++){const p=parts[i];
 if(p.startsWith("--")){const eq=p.indexOf("=");if(eq>0)flags[p.slice(2,eq)]=p.slice(eq+1);else if(i+1<parts.length&&!parts[i+1].startsWith("-"))flags[p.slice(2)]=parts[++i];else flags[p.slice(2)]=true;}
 else if(p.startsWith("-")&&p.length>1&&!/^-\d/.test(p)){const name=p.slice(1);if(["n","l","o"].includes(name)&&i+1<parts.length)flags[name]=parts[++i];else flags[name]=true;}
 else pos.push(p);}return{pos,flags};}
const RES={pod:"pods",pods:"pods",po:"pods",deployment:"deployments",deployments:"deployments",deploy:"deployments",service:"services",services:"services",svc:"services",namespace:"namespaces",namespaces:"namespaces",ns:"namespaces",node:"nodes",nodes:"nodes",no:"nodes",daemonset:"daemonsets",daemonsets:"daemonsets",ds:"daemonsets",configmap:"configmaps",configmaps:"configmaps",cm:"configmaps",secret:"secrets",secrets:"secrets",role:"roles",roles:"roles",rolebinding:"rolebindings",rolebindings:"rolebindings",all:"all"};
function table(rows){if(!rows.length)return"";const w=rows[0].map((_,i)=>Math.max(...rows.map(r=>String(r[i]).length)));
 return rows.map(r=>r.map((v,i)=>String(v).padEnd(w[i]+3)).join("").trimEnd()).join("\n");}
function listNs(c,flags){if(flags.A||flags["all-namespaces"])return null;return flags.n||flags.namespace||c.current_namespace;}
function getCmd(c,args){const{pos,flags}=args;let res=RES[(pos[0]||"").toLowerCase()];
 if(!res)return{out:"error: the server doesn't have a resource type \""+(pos[0]||"")+"\"",ok:false};
 const ns=listNs(c,flags),name=pos[1];
 const inNs=o=>ns===null||o.namespace===ns;
 if(res==="all"){return{out:getCmd(c,{pos:["pods"],flags}).out+"\n"+getCmd(c,{pos:["services"],flags}).out,ok:true};}
 if(res==="namespaces"){const rows=[["NAME","STATUS","AGE"]];c.namespaces.forEach(n=>rows.push([n,"Active","10d"]));return{out:table(rows),ok:true};}
 if(res==="nodes"){const rows=[["NAME","STATUS","ROLES","AGE","VERSION"]];Object.values(c.nodes).forEach(n=>rows.push([n.name,n.unschedulable?"Ready,SchedulingDisabled":n.status,n.roles,"10d","v1.30.0"]));return{out:table(rows),ok:true};}
 const store=c[res];let items=Object.values(store).filter(inNs);
 if(name)items=items.filter(o=>o.name===name);
 if(name&&!items.length)return{out:'Error from server (NotFound): '+(pos[0])+' "'+name+'" not found',ok:false};
 if(!items.length)return{out:"No resources found in "+(ns||"all namespaces")+" namespace.",ok:true};
 let rows;
 if(res==="pods"){rows=[ns===null?["NAMESPACE","NAME","READY","STATUS","RESTARTS","AGE"]:["NAME","READY","STATUS","RESTARTS","AGE"]];
  items.forEach(p=>rows.push(ns===null?[p.namespace,p.name,p.ready,p.status,p.restarts,"1m"]:[p.name,p.ready,p.status,p.restarts,"1m"]));}
 else if(res==="deployments"){rows=[["NAME","READY","UP-TO-DATE","AVAILABLE","AGE"]];items.forEach(d=>rows.push([d.name,d.replicas+"/"+d.replicas,d.replicas,d.replicas,"1m"]));}
 else if(res==="services"){rows=[["NAME","TYPE","CLUSTER-IP","EXTERNAL-IP","PORT(S)","AGE"]];items.forEach(s=>rows.push([s.name,s.type,s.cluster_ip,s.external_ip,s.port+"/"+(s.node_port?("TCP,"+s.node_port+"/TCP"):"TCP"),"1m"]));}
 else if(res==="daemonsets"){rows=[["NAME","DESIRED","CURRENT","READY","UP-TO-DATE","AVAILABLE","AGE"]];items.forEach(d=>rows.push([d.name,d.desired,d.desired,d.ready,d.desired,d.ready,"1m"]));}
 else{rows=[["NAME","AGE"]];items.forEach(o=>rows.push([o.name,"1m"]));}
 return{out:table(rows),ok:true};}
function describeCmd(c,args){const{pos,flags}=args;const res=RES[(pos[0]||"").toLowerCase()],name=pos[1],ns=flags.n||c.current_namespace;
 if(res==="nodes"){const n=c.nodes[name];if(!n)return{out:'Error from server (NotFound): nodes "'+name+'" not found',ok:false};
  return{out:"Name:               "+n.name+"\nRoles:              "+n.roles+"\nLabels:             "+Object.entries(n.labels).map(([k,v])=>k+"="+v).join("\n                    ")+"\nTaints:             "+(n.taints.length?n.taints.join(", "):"<none>")+"\nUnschedulable:      "+n.unschedulable,ok:true};}
 if(res==="pods"){const p=c.pods[key(ns,name)];if(!p)return{out:'Error from server (NotFound): pods "'+name+'" not found',ok:false};
  return{out:"Name:         "+p.name+"\nNamespace:    "+p.namespace+"\nNode:         "+p.node+"\nStatus:       "+p.status+"\nIP:           "+p.ip+"\nLabels:       "+Object.entries(p.labels).map(([k,v])=>k+"="+v).join(",")+"\nAnnotations:  "+Object.entries(p.annotations).map(([k,v])=>k+"="+v).join(",")+"\nContainers:\n  "+p.name+":\n    Image:    "+p.image,ok:true};}
 if(res==="deployments"){const d=c.deployments[key(ns,name)];if(!d)return{out:"Error from server (NotFound)",ok:false};
  return{out:"Name:                   "+d.name+"\nNamespace:              "+d.namespace+"\nReplicas:               "+d.replicas+" desired | "+d.replicas+" updated | "+d.replicas+" total\nPod Template:\n  Labels:  app="+d.name+"\n  Containers:\n   "+d.name+":\n    Image:  "+d.image,ok:true};}
 return getCmd(c,args);}
function applyYaml(c,yaml){
 const docs=yaml.split(/^---$/m).map(s=>s.trim()).filter(Boolean);const outs=[];
 for(const doc of docs){
  const kind=(doc.match(/^kind:\s*(\S+)/m)||[])[1];
  const name=(doc.match(/metadata:\s*\n\s+name:\s*(\S+)/)||doc.match(/^\s+name:\s*(\S+)/m)||[])[1];
  const ns=(doc.match(/namespace:\s*(\S+)/)||[])[1]||"default";
  const image=(doc.match(/image:\s*(\S+)/)||[])[1]||"nginx";
  if(kind==="Pod"){const sel={};const m=doc.match(/nodeSelector:\s*\n\s+(\S+):\s*(\S+)/);if(m)sel[m[1]]=m[2];
   addPod(c,ns,name,{image,labels:{app:name},node_selector:sel});outs.push("pod/"+name+" created");}
  else if(kind==="Deployment"){const replicas=parseInt((doc.match(/replicas:\s*(\d+)/)||[])[1]||"1",10);
   const res={};const grab=(sec,field)=>{const r=new RegExp(sec+":[\\s\\S]*?"+field+":\\s*\"?([^\"\\n]+)\"?");const mm=doc.match(r);return mm?mm[1].trim():null;};
   const rc=grab("requests","cpu"),rm=grab("requests","memory"),lc=grab("limits","cpu"),lm=grab("limits","memory");
   if(rc)res.requests_cpu=rc;if(rm)res.requests_memory=rm;if(lc)res.limits_cpu=lc;if(lm)res.limits_memory=lm;
   addDep(c,ns,name,image,replicas,{app:name},res);outs.push("deployment.apps/"+name+" created");}
  else if(kind==="DaemonSet"){addDS(c,ns,name,image);outs.push("daemonset.apps/"+name+" created");}
  else if(kind==="Role"){const resources=((doc.match(/resources:\s*\[([^\]]*)\]/)||[])[1]||"").split(",").map(s=>s.trim().replace(/"/g,"")).filter(Boolean);
   const verbs=((doc.match(/verbs:\s*\[([^\]]*)\]/)||[])[1]||"").split(",").map(s=>s.trim().replace(/"/g,"")).filter(Boolean);
   c.roles[key(ns,name)]={name,rules:[{verbs,resources}]};outs.push("role.rbac.authorization.k8s.io/"+name+" created");}
  else if(kind==="RoleBinding"){const subj=(doc.match(/subjects:[\s\S]*?name:\s*(\S+)/)||[])[1];
   const role=(doc.match(/roleRef:[\s\S]*?name:\s*(\S+)/)||[])[1];
   c.rolebindings[key(ns,name)]={name,role,subjects:subj?[subj]:[]};outs.push("rolebinding.rbac.authorization.k8s.io/"+name+" created");}
  else if(kind==="Service"){const port=parseInt((doc.match(/port:\s*(\d+)/)||[])[1]||"80",10);
   const type=(doc.match(/type:\s*(\S+)/)||[])[1]||"ClusterIP";addService(c,ns,name,type,port,port,{app:name});outs.push("service/"+name+" created");}
  else if(kind==="Namespace"){if(!c.namespaces.includes(name))c.namespaces.push(name);outs.push("namespace/"+name+" created");}
  else outs.push((kind||"object").toLowerCase()+"/"+name+" created (simulated)");
 }
 return{out:outs.join("\n"),ok:true};}
function runCommand(c,command,yaml){
 const raw=(command||"").trim();if(!raw)return{out:"",ok:false};
 const parts=raw.split(/\s+/);
 if(parts[0]!=="kubectl")return{out:"bash: "+parts[0]+": command not found (this terminal only speaks kubectl)",ok:false};
 const verb=(parts[1]||"").toLowerCase();const args=parseArgs(parts.slice(2));const{pos,flags}=args;
 const ns=flags.n||flags.namespace||c.current_namespace;
 try{
 switch(verb){
  case "get":return getCmd(c,args);
  case "describe":return describeCmd(c,args);
  case "run":{const name=pos[0];if(!name)return{out:"error: NAME is required",ok:false};
   if(!c.namespaces.includes(ns))return{out:'Error from server (NotFound): namespaces "'+ns+'" not found',ok:false};
   if(c.pods[key(ns,name)])return{out:'Error from server (AlreadyExists): pods "'+name+'" already exists',ok:false};
   addPod(c,ns,name,{image:flags.image||"nginx",labels:{run:name}});return{out:"pod/"+name+" created",ok:true};}
  case "create":{const what=(pos[0]||"").toLowerCase();
   if(what==="deployment"){const name=pos[1];addDep(c,ns,name,flags.image||"nginx",parseInt(flags.replicas||"1",10));return{out:"deployment.apps/"+name+" created",ok:true};}
   if(what==="namespace"||what==="ns"){const name=pos[1];if(c.namespaces.includes(name))return{out:'Error from server (AlreadyExists): namespaces "'+name+'" already exists',ok:false};c.namespaces.push(name);return{out:"namespace/"+name+" created",ok:true};}
   if(what==="configmap"){const name=pos[1];const data={};const lit=flags["from-literal"];if(lit){const i=lit.indexOf("=");data[lit.slice(0,i)]=lit.slice(i+1);}c.configmaps[key(ns,name)]={name,namespace:ns,data};return{out:"configmap/"+name+" created",ok:true};}
   if(what==="secret"){const name=pos[2]||pos[1];const keys=[];const lit=flags["from-literal"];if(lit)keys.push(lit.split("=")[0]);c.secrets[key(ns,name)]={name,namespace:ns,keys};return{out:"secret/"+name+" created",ok:true};}
   if(what==="service"){const type=pos[1]==="nodeport"?"NodePort":"ClusterIP";const name=pos[2];addService(c,ns,name,type,parseInt(flags.tcp||"80",10),80,{app:name});return{out:"service/"+name+" created",ok:true};}
   return{out:"error: unknown create type '"+what+"' in this simulator",ok:false};}
  case "scale":{const res=RES[(pos[0]||"").toLowerCase()];const name=(pos[1]||"").split("/").pop();
   const d=c.deployments[key(ns,name)];if(res!=="deployments"||!d)return{out:"Error from server (NotFound): deployment not found",ok:false};
   d.replicas=parseInt(flags.replicas||"1",10);syncDep(c,d);return{out:"deployment.apps/"+name+" scaled",ok:true};}
  case "set":{if(pos[0]==="image"){const name=(pos[1]||"").split("/").pop();const d=c.deployments[key(ns,name)];
    if(!d)return{out:"Error from server (NotFound): deployment not found",ok:false};
    const img=(pos[2]||"").split("=").slice(1).join("=");if(img){d.image=img;d.revision++;d.history.push(img);syncDep(c,d);}
    return{out:"deployment.apps/"+name+" image updated",ok:true};}
   return{out:"error: only 'kubectl set image' is simulated here",ok:false};}
  case "expose":{const name=(pos[1]||pos[0]||"").split("/").pop();const d=c.deployments[key(ns,name)];
   if(!d)return{out:"Error from server (NotFound): deployment not found",ok:false};
   const svcName=flags.name||name;const port=parseInt(flags.port||"80",10);
   addService(c,ns,svcName,flags.type||"ClusterIP",port,parseInt(flags["target-port"]||port,10),{app:name});
   return{out:"service/"+svcName+" exposed",ok:true};}
  case "label":{const res=RES[(pos[0]||"").toLowerCase()];const name=pos[1];const kv=(pos[2]||"").split("=");
   if(res==="nodes"&&c.nodes[name]){if(kv[0].endsWith("-"))delete c.nodes[name].labels[kv[0].slice(0,-1)];else c.nodes[name].labels[kv[0]]=kv[1];
    return{out:"node/"+name+" labeled",ok:true};}
   return{out:"error: labeling that resource is not simulated here",ok:false};}
  case "taint":{const name=pos[1];const t=pos[2];if(!c.nodes[name])return{out:"Error from server (NotFound): node not found",ok:false};
   if(t&&t.endsWith("-"))c.nodes[name].taints=c.nodes[name].taints.filter(x=>!x.startsWith(t.slice(0,-1)));
   else if(t&&!c.nodes[name].taints.includes(t))c.nodes[name].taints.push(t);
   return{out:"node/"+name+" tainted",ok:true};}
  case "cordon":case "uncordon":{const n=c.nodes[pos[0]];if(n)n.unschedulable=verb==="cordon";return{out:"node/"+pos[0]+" "+verb+"ed",ok:!!n};}
  case "apply":{if(!yaml)return{out:"No manifest was sent with this command. In KubeReady labs, use the Insert YAML button under the task - it sends the manifest for you.",ok:false};
   return applyYaml(c,yaml);}
  case "auth":{if(pos[0]==="can-i"){const yes=canI(c,pos[1],pos[2],flags.as||"you",ns);return{out:yes?"yes":"no",ok:true};}
   return{out:"error: only 'auth can-i' is simulated",ok:false};}
  case "logs":{const name=pos[0];const txt=c.logs[key(ns,name)];
   if(txt)return{out:txt,ok:true};
   if(c.pods[key(ns,name)])return{out:"[simulated logs] "+name+" started, ready to serve",ok:true};
   return{out:'Error from server (NotFound): pods "'+name+'" not found',ok:false};}
  case "rollout":{const name=(pos[1]||"").split("/").pop();const d=c.deployments[key(ns,name)];
   if(pos[0]==="status"&&d)return{out:'deployment "'+name+'" successfully rolled out',ok:true};
   if(pos[0]==="history"&&d)return{out:"REVISION  CHANGE-CAUSE\n"+d.history.map((h,i)=>(i+1)+"         image="+h).join("\n"),ok:true};
   if(pos[0]==="undo"&&d&&d.history.length>1){d.history.pop();d.image=d.history[d.history.length-1];syncDep(c,d);return{out:"deployment.apps/"+name+" rolled back",ok:true};}
   return{out:"error: rollout target not found",ok:false};}
  case "delete":{const res=RES[(pos[0]||"").toLowerCase()];const name=pos[1];
   if(res&&c[res]&&c[res][key(ns,name)]){delete c[res][key(ns,name)];return{out:pos[0]+' "'+name+'" deleted',ok:true};}
   return{out:"Error from server (NotFound)",ok:false};}
  case "config":{if(pos[0]==="current-context")return{out:"kubeready-context",ok:true};
   if(pos[0]==="get-contexts")return{out:"CURRENT   NAME                CLUSTER\n*         kubeready-context   kubeready\n          minikube            minikube",ok:true};
   return{out:"simulated kubeconfig: context kubeready-context, namespace "+c.current_namespace,ok:true};}
  case "version":return{out:"Client Version: v1.30.0\nServer Version: v1.30.0 (simulated)",ok:true};
  case "cluster-info":return{out:"Kubernetes control plane is running at https://127.0.0.1:6443 (simulated)",ok:true};
  case "top":return{out:table([["NAME","CPU(cores)","MEMORY(bytes)"],["node01","120m","900Mi"],["node02","80m","700Mi"]]),ok:true};
  case "explain":return{out:(pos[0]||"resource")+": simulated explain - use the study guide for the full picture.",ok:true};
  case "api-resources":return{out:table([["NAME","SHORTNAMES","APIVERSION","NAMESPACED","KIND"],["pods","po","v1","true","Pod"],["deployments","deploy","apps/v1","true","Deployment"],["services","svc","v1","true","Service"],["nodes","no","v1","false","Node"]]),ok:true};
  case "help":case "--help":case "-h":return{out:"Simulated kubectl. Try: get, describe, run, create, apply, scale, set image, expose, label, taint, logs, rollout, auth can-i, delete, config, version.",ok:true};
  default:return{out:"error: unknown command \""+verb+"\" for \"kubectl\" in this simulator. Try 'kubectl help'.",ok:false};
 }}catch(e){return{out:"error: "+e.message,ok:false};}}

/* ---- checkers (port of checkers.py) ---- */
function evaluate(c,history,spec){
 const kind=spec.kind,ns=spec.ns||"default";
 if(kind==="both"){for(const s of spec.checks){const r=evaluate(c,history,s);if(!r[0])return r;}return[true,""];}
 if(kind==="pod_exists"){const p=c.pods[key(ns,spec.name)];
  if(!p)return[false,"There is no pod named '"+spec.name+"' in namespace '"+ns+"' yet."];
  if(spec.image_contains&&!p.image.includes(spec.image_contains))return[false,"Pod '"+spec.name+"' exists, but it runs image '"+p.image+"', not one containing '"+spec.image_contains+"'."];
  return[true,""];}
 if(kind==="pod_in_ns"){if(!c.namespaces.includes(ns))return[false,"Namespace '"+ns+"' does not exist yet, so nothing can run in it."];
  const p=c.pods[key(ns,spec.name)];if(!p){const others=Object.values(c.pods).filter(x=>x.name===spec.name);
   if(others.length)return[false,"Pod '"+spec.name+"' exists, but in namespace '"+others[0].namespace+"', not '"+ns+"'. The -n flag decides where a pod lands."];
   return[false,"No pod named '"+spec.name+"' exists in namespace '"+ns+"' yet."];}return[true,""];}
 if(kind==="namespace_exists")return c.namespaces.includes(spec.name)?[true,""]:[false,"Namespace '"+spec.name+"' has not been created yet."];
 if(kind==="deployment"){const d=c.deployments[key(ns,spec.name)];
  if(!d)return[false,"There is no deployment named '"+spec.name+"' in namespace '"+ns+"' yet."];
  if(spec.replicas!=null&&d.replicas!==spec.replicas)return[false,"Deployment '"+spec.name+"' exists, but it is set to "+d.replicas+" replicas, not "+spec.replicas+"."];
  if(spec.image_contains&&!d.image.includes(spec.image_contains))return[false,"Deployment '"+spec.name+"' still runs image '"+d.image+"', not one containing '"+spec.image_contains+"'."];
  return[true,""];}
 if(kind==="deployment_pods"){const d=c.deployments[key(ns,spec.name)];if(!d)return[false,"Deployment '"+spec.name+"' does not exist yet."];
  const n=Object.values(c.pods).filter(p=>p.namespace===ns&&p.owner==="Deployment/"+spec.name).length;
  return n===spec.count?[true,""]:[false,"Deployment '"+spec.name+"' currently has "+n+" pods, not "+spec.count+". The replica count and the pod count must agree."];}
 if(kind==="service"){const s=c.services[key(ns,spec.name)];
  if(!s)return[false,"There is no service named '"+spec.name+"' in namespace '"+ns+"' yet."];
  if(spec.type&&s.type!==spec.type)return[false,"Service '"+spec.name+"' exists, but its type is "+s.type+", not "+spec.type+"."];
  if(spec.port&&s.port!==spec.port)return[false,"Service '"+spec.name+"' listens on port "+s.port+", not "+spec.port+"."];
  return[true,""];}
 if(kind==="node_label"){const n=c.nodes[spec.node];if(!n)return[false,"Node '"+spec.node+"' was not found."];
  const a=n.labels[spec.key];return a===spec.value?[true,""]:[false,"Node '"+spec.node+"' has label "+spec.key+"="+(a===undefined?"None":a)+", not "+spec.value+". Labels are exact key=value pairs."];}
 if(kind==="node_taint"){const n=c.nodes[spec.node];if(!n)return[false,"Node '"+spec.node+"' was not found."];
  return n.taints.some(t=>t.includes(spec.contains))?[true,""]:[false,"Node '"+spec.node+"' has taints "+(n.taints.join(", ")||"none")+", and none of them contains '"+spec.contains+"'." ];}
 if(kind==="deployment_resources"){const d=c.deployments[key(ns,spec.name)];if(!d)return[false,"Deployment '"+spec.name+"' does not exist yet."];
  for(const f of["requests_cpu","requests_memory","limits_cpu","limits_memory"])
   if(spec[f]&&String(d.resources[f])!==String(spec[f]))return[false,"Deployment '"+spec.name+"' has "+f.replace("_"," ")+" = "+d.resources[f]+", not "+spec[f]+". Requests and limits are set per container."];
  return[true,""];}
 if(kind==="daemonset")return c.daemonsets[key(ns,spec.name)]?[true,""]:[false,"There is no DaemonSet named '"+spec.name+"' in namespace '"+ns+"' yet."];
 if(kind==="can_i"){const got=canI(c,spec.verb,spec.resource,spec.subject,ns);
  return got===spec.expect?[true,""]:[false,"Right now '"+spec.subject+"' can-i "+spec.verb+" "+spec.resource+" answers "+(got?"yes":"no")+", but this step needs "+(spec.expect?"yes":"no")+". A Role only counts once a RoleBinding connects it to the user."];}
 if(kind==="configmap"){const cm=c.configmaps[key(ns,spec.name)];if(!cm)return[false,"There is no ConfigMap named '"+spec.name+"' in namespace '"+ns+"' yet."];
  for(const k of(spec.keys||[]))if(!(k in cm.data))return[false,"ConfigMap '"+spec.name+"' exists, but it has no key '"+k+"'."];
  return[true,""];}
 if(kind==="secret"){const s=c.secrets[key(ns,spec.name)];if(!s)return[false,"There is no Secret named '"+spec.name+"' in namespace '"+ns+"' yet."];
  for(const k of(spec.keys||[]))if(!s.keys.includes(k))return[false,"Secret '"+spec.name+"' exists, but it has no key '"+k+"'."];
  return[true,""];}
 if(kind==="command_ran"){const norm=history.map(h=>h.toLowerCase());
  for(const needle of(spec.all_of||[]))if(!norm.some(h=>h.includes(needle.toLowerCase())))
   return[false,"You have not run a command containing '"+needle+"' yet. This step is about inspecting the cluster, so the command itself is the work."];
  const any=spec.any_of||[];if(any.length&&!any.some(n=>norm.some(h=>h.includes(n.toLowerCase()))))
   return[false,"None of the inspection commands for this step have been run yet: "+any.join(" or ")+"."];
  return[true,""];}
 return[false,"Unknown checker kind '"+kind+"'."];
}
/* ---- teaching (port of teaching.py) ---- */
function plainDescription(command){const parts=(command||"").trim().split(/\s+/).filter(Boolean);
 if(!parts.length)return"You submitted an empty command.";
 if(parts[0]!=="kubectl"||parts.length<2)return"You ran '"+command.trim()+"', which is not a kubectl command.";
 const verbs={get:"look at the cluster with 'kubectl get'",describe:"inspect an object with 'kubectl describe'",run:"start a single pod with 'kubectl run'",create:"create an object with 'kubectl create'",apply:"apply a YAML manifest",scale:"change a replica count with 'kubectl scale'",set:"change a field with 'kubectl set'",expose:"expose a deployment as a service",delete:"delete an object",label:"add a label",taint:"add a taint to a node",logs:"read pod logs",rollout:"work with a deployment rollout",auth:"ask an RBAC permission question",config:"work with the kubeconfig"};
 const base=verbs[parts[1]]||("use 'kubectl "+parts[1]+"'");const rest=parts.slice(2).join(" ");
 return"You tried to "+base+(rest?" ("+rest+")":"")+".";}
window.KR_SIM={newCluster,runCommand,evaluate,plainDescription};
if(typeof module!=="undefined")module.exports=window.KR_SIM;
})();
