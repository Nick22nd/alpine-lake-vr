import * as T from 'three';

const sphere = new T.SphereGeometry(1, 16, 12);
const materials = new Map();
const skin = '#ffdbc1', gold = '#ffc65a', red = '#e63821', dark = '#2b1a32';

export function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  parent.add(node);
  node.position.set(x,y,z);
  return node;
}

function part(parent, geometry, tint, x, y, z) {
  if (!materials.has(tint)) {
    materials.set(tint, new T.MeshStandardMaterial({
      color:tint, emissive:tint, emissiveIntensity:.29, roughness:.82,
    }));
  }
  const node = new T.Mesh(geometry, materials.get(tint));
  parent.add(node);
  node.position.set(x,y,z);
  return node;
}

function oval(parent, tint, x,y,z, width,height,depth) {
  const node = part(parent,sphere,tint,x,y,z);
  node.scale.set(width,height,depth);
  return node;
}

function hoop(parent, tint, x,y,z, radius, thickness) {
  return part(parent,new T.TorusGeometry(radius,thickness,6,28),tint,x,y,z);
}

export function companion(parent, role) {
  const root = group(parent);
  const yoimiya = role === 'yoimiya';
  const paimon = role === 'paimon';
  const hair = yoimiya ? '#ffc877' : paimon ? '#fff8ed' : '#521932';
  const dress = yoimiya ? red : paimon ? '#fffbef' : '#933177';
  const body = group(root,0,.57);
  const head = group(body,0,.75);
  const arms = [], legs = [], knees = [];
  oval(head, skin,0,0,0,.32,.32,.30);
  oval(head,hair,0,.078,-.075,.36,.36,.33);
  for (const side of [-1,1]) {
    oval(head,hair,side*.284,.022,.093,.074,.255,.1).rotation.z = side*.14;
    oval(head,dark,side*.132,-.025,.277,.044,.068,.018).rotation.y = side*.39;
    oval(head,yoimiya ? '#d97928' : '#527cb8',side*.132,-.044,.291,.031,.039,.009);
    oval(head,'#ffffff',side*.132-.009,-.004,.298,.014,.016,.009);
    oval(head,'#fb9d90',side*.189,-.1,.232,.042,.017,.013).rotation.y = side*.62;
    oval(head,hair,side*.15,.216,.21,.115,.175,.086).rotation.z = side*.45;
    const arm = group(body,side*.196,.344);
    arms.push(arm);
    oval(arm, dress,0,-.104,0,.086,.155,.09);
    oval(arm, skin,0,-.31,0,.056,.16,.056);
    oval(arm, gold,0,-.41,0,.071,.028,.068);
    oval(arm,skin,0,-.49,0,.077,.088,.065);
    const leg = group(body,side*.093,0);
    legs.push(leg);
    const knee = group(leg,0,-.275);
    knees.push(knee);
    oval(leg,skin,0,-.135,0,.072,.168,.075);
    oval(knee,skin,0,-.043,0,.069,.103,.072);
    oval(knee,dark,0,-.15,0,.081,.125,.079);
    oval(knee,dark,0,-.234,.046,.089,.065,.13);
    oval(knee,gold,0,-.098,0,.084,.02,.082);
  }
  oval(head,hair,-.04,.207,.255,.089,.177,.061).rotation.z = -.41;
  part(head,new T.TorusGeometry(.052,.008,6,16,1.9), '#9b473d',0,-.098,.281).rotation.z = -2.52;
  oval(body,dress,0,.213,0,.21,.256,.153);
  part(body,new T.CylinderGeometry(.157,.273,.24,16),yoimiya?dark:dress,0,.043,0);
  oval(body, gold,0,.147,0,.208,.04,.162);
  oval(body,'#ffefe2',0,.32,.12,.065,.172,.038).rotation.z = -.74;
  if (yoimiya) {
    oval(head,hair,.21,.331,-.208,.157,.17,.164);
    oval(head,hair,.36,.233,-.25,.109,.238,.124).rotation.z = .55;
    for (const side of [-1,1]) {
      oval(head,red,.195 + side*.104,.347,-.035,.064,.131,.048).rotation.z = side * -.79;
      hoop(body,'#a41a1c',side*.16,.272,-.17,.19,.043);
      oval(body,red,side*.177,-.029,-.16,.065,.278,.039).rotation.z = side*.33;
    }
    oval(head,gold,.2,.35,.027,.043,.043,.033);
    hoop(head,red,-.32,-.168,.1,.063,.014);
  } else if (paimon) {
    hoop(head,'#ffaf87',0,.555,0,.31,.026).rotation.x = Math.PI/2;
    oval(body,'#23345d',0,.413,0,.24,.071,.176);
    body.scale.setScalar(.46);
    body.position.y *= .46;
  } else {
    oval(head,hair,0,-.28,-.178,.28,.35,.15);
    root.scale.setScalar(.78);
  }
  return {root, body, head, arms, legs, knees};
}

export function hillside(parent) {
  const chair = group(parent,-1.39,0,-2.85);
  const fairy = group(parent);
  oval(chair,'#64432d',0,.32,0,.27,.054,.23);
  oval(chair,'#64432d',0,.57,-.19,.267,.32,.05);
  for (const side of [-1,1]) {
    hoop(chair,'#242236',side*.29,.316,0,.295,.025).rotation.y = Math.PI/2;
    for (let i=0;i<5;i++) {
      oval(chair,'#b99d79',side*.29,.316,0,.009,.29,.01).rotation.x = i*Math.PI/5;
    }
    oval(fairy,dark,side*.067,.02,.164,.013,.028,.013);
    oval(fairy,'#66b53e',side*.154,.19,0,.11,.24,.116).rotation.z = side*.91;
    oval(fairy,'#ff9f95',side*.084,.327,0,.058,.115,.055).rotation.z = side*1.14;
  }
  oval(fairy,'#fff0ad',0,0,0,.189,.21,.174);
  return fairy;
}

export function glider(parent) {
  const wings = group(parent);
  const hands = [];
  const sleeves = group(parent);
  for (const side of [-1,1]) {
    for (let i=0;i<7;i++) {
      const feather = oval(wings,i%2 ? '#344361' : '#172339',side*(2.39-i*.072),.29-i*.152,-.35,.15,1.29-i*.088,.055);
      feather.rotation.z = -side*(1.04-i*.091);
      feather.rotation.y = side*.16;
    }
    oval(wings,gold,side*2.44,.37,-.31,.038,1.37,.031).rotation.z = -side*1.04;
    const hand = group(sleeves);
    hands.push(hand);
    oval(hand,dark,side*.284,-.31,.62,.093,.098,.36).rotation.y = side*.29;
    oval(hand,gold,side*.244,-.31,.48,.105,.102,.035);
    oval(hand,skin,side*.185,-.31,.342,.092,.079,.129);
  }
  return {wings,hands,sleeves};
}
