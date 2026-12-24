// [FON-02]
const W=1600,H=1000;
const rnd=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const grad=(c,y0,y1,...cs)=>{const g=c.createLinearGradient(0,y0,0,y1);cs.forEach((k,i)=>g.addColorStop(i/(cs.length-1),k));return g};
const glow=(c,x,y,r,col)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)};
const ridge=(c,y,a,r,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(0,H);const p=[r()*6,r()*6,r()*6,r()*6];for(let x=0;x<=W;x+=4)c.lineTo(x,y-a*(Math.sin(x/310+p[0])*.5+Math.abs(Math.sin(x/170+p[1]))*.6+Math.abs(Math.sin(x/61+p[2]))*.18+Math.sin(x/19+p[3])*.04));c.lineTo(W,H);c.fill()};
// [FON-01]
export const FONDS = {
cretes:['Crêtes',c=>{const r=rnd(77);c.fillStyle=grad(c,0,720,'#2a2140','#7d3f5e','#e5785f','#f9c58a');c.fillRect(0,0,W,H);glow(c,1090,470,430,'#ffe0a8dd');c.fillStyle='#fff0cf';c.beginPath();c.arc(1090,470,52,0,7);c.fill();[['#c0686a',570,110],['#8d4a5e',660,130],['#5b334e',750,130],['#35223a',845,110],['#1a1322',940,90]].forEach(([k,y,a])=>ridge(c,y,a,r,k))}],
aurore:['Aurore',c=>{const r=rnd(1234);c.fillStyle=grad(c,0,H,'#071420','#0e2f3a','#1d4a48');c.fillRect(0,0,W,H);c.fillStyle='#fff';for(let i=0;i<220;i++){c.globalAlpha=r()*.8;c.fillRect(r()*W,r()*620,1.6,1.6)}for(let x=0;x<W;x+=3){const y=360+Math.sin(x/210)*110+Math.sin(x/83)*30,h=230+Math.sin(x/47)*60;c.globalAlpha=.34+.2*Math.sin(x/29);c.fillStyle=grad(c,y-h,y+70,'#7a5fd000','#4fd0a8','#4fd0a800');c.fillRect(x,y-h,3,h+70)}c.globalAlpha=1;ridge(c,850,120,r,'#0a2226');ridge(c,940,80,r,'#051214')}],
labo:['Labo rouge',c=>{const r=rnd(42);c.fillStyle=grad(c,0,H,'#2a0508','#6a0d14','#1a0305');c.fillRect(0,0,W,H);glow(c,420,240,620,'#ff3a2ecc');for(let i=0;i<26;i++){const x=r()*W,y=300+r()*600,q=20+r()*70;c.globalAlpha=.1+r()*.22;c.fillStyle=r()>.4?'#ff5a44':'#ffb27a';c.beginPath();c.arc(x,y,q,0,7);c.fill()}c.globalAlpha=1;c.strokeStyle='#1c0405';c.lineWidth=5;c.beginPath();c.moveTo(0,150);c.quadraticCurveTo(800,270,W,120);c.stroke();[260,560,860,1160].forEach((x,i)=>{const y=[190,212,205,172][i];c.save();c.translate(x,y);c.rotate((i-1.5)*.03);c.fillStyle='#e8b4a4';c.fillRect(0,0,190,240);c.fillStyle='#4a0f14';c.fillRect(14,14,162,190);c.fillStyle='#a8413c';c.beginPath();c.moveTo(14,204);c.lineTo(70,90+i*14);c.lineTo(110,150);c.lineTo(140,110);c.lineTo(176,204);c.fill();c.fillStyle='#1c0405';c.fillRect(88,-16,14,34);c.restore()})}],
dunes:['Dunes',c=>{c.fillStyle=grad(c,0,620,'#a9cbd3','#f1e2c8');c.fillRect(0,0,W,H);[['#e9bd8c','#d79a68',560],['#dc9f6b','#b9713f',690],['#c47c49','#8a4a2a',830]].forEach(([a,b,y],i)=>{const f=x=>y-90*Math.sin(x/(330+i*70)+i*2)-30*Math.sin(x/150+i);c.fillStyle=grad(c,y-120,y+260,a,b);c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x+=5)c.lineTo(x,f(x));c.lineTo(W,H);c.fill();c.fillStyle='#5a2a1a33';c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x+=5)c.lineTo(x,f(x)+30+70*Math.abs(Math.sin(x/260+i)));c.lineTo(W,H);c.fill()})}]};

const toile = (l, h) => Object.assign(document.createElement("canvas"), { width: l, height: h });
const cache = {};
let perso = null;

// [FON-03]
export async function importer(octets) {
  const image = await createImageBitmap(new Blob([octets]));
  const k = Math.min(1, 2560 / image.width);
  perso = toile(Math.max(1, Math.round(image.width * k)), Math.max(1, Math.round(image.height * k)));
  perso.getContext("2d").drawImage(image, 0, 0, perso.width, perso.height);
}

export const aPerso = () => perso !== null;

export async function exporter() {
  const blob = await new Promise((ok) => perso.toBlob(ok, "image/jpeg", 0.9));
  return new Uint8Array(await blob.arrayBuffer());
}

function image(cle) {
  if (cle === "perso" && perso) return perso;
  const nom = FONDS[cle] ? cle : "cretes";
  if (!cache[nom]) {
    cache[nom] = toile(W, H);
    FONDS[nom][1](cache[nom].getContext("2d"));
  }
  return cache[nom];
}

function adresse(source, l, h) {
  const t = toile(l, h);
  t.getContext("2d").drawImage(source, 0, 0, l, h);
  return t.toDataURL("image/jpeg", 0.88);
}

export const vignette = (cle) => adresse(image(cle), 240, 150);

export const net = (cle) => {
  const i = image(cle);
  return adresse(i, i.width, i.height);
};

// [FON-04]
export function flou(cle, rayon) {
  if (!rayon) return net(cle);
  const source = image(cle);
  const l = 320;
  const h = Math.max(1, Math.round((l * source.height) / source.width));
  const t = toile(l, h);
  const c = t.getContext("2d");
  c.drawImage(source, 0, 0, l, h);
  const im = c.getImageData(0, 0, l, h);
  const d = im.data;
  const tampon = new Float32Array(d.length);
  const passe = (de, vers, n, m, pn, pm) => {
    for (let j = 0; j < m; j++)
      for (let k = 0; k < 3; k++) {
        const en = (i) => (Math.min(n - 1, Math.max(0, i)) * pn + j * pm) * 4 + k;
        let somme = 0;
        for (let i = -rayon; i <= rayon; i++) somme += de[en(i)];
        for (let i = 0; i < n; i++) {
          vers[en(i)] = somme / (2 * rayon + 1);
          somme += de[en(i + rayon + 1)] - de[en(i - rayon)];
        }
      }
  };
  for (let i = 0; i < 3; i++) {
    passe(d, tampon, l, h, 1, l);
    passe(tampon, d, h, l, l, 1);
  }
  c.putImageData(im, 0, 0);
  return adresse(t, 960, Math.round((960 * h) / l));
}
