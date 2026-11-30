const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height, floor = 500;
const keys = new Set();
let muted = false, gameOver = false, last = 0, shake = 0, sparks = [], message = '', messageTime = 0;

const attacks = {
  u: { name: 'LIGHT PUNCH', damage: 5, reach: 78, duration: 190, push: 7, color: '#8cecff' },
  i: { name: 'MEDIUM PUNCH', damage: 9, reach: 102, duration: 260, push: 12, color: '#f5cf67' },
  o: { name: 'HEAVY PUNCH', damage: 15, reach: 126, duration: 360, push: 19, color: '#ff765f' },
  j: { name: 'LIGHT KICK', damage: 6, reach: 88, duration: 210, push: 8, color: '#91f29a' },
  k: { name: 'MEDIUM KICK', damage: 10, reach: 116, duration: 290, push: 14, color: '#d995ff' },
  l: { name: 'HEAVY KICK', damage: 17, reach: 142, duration: 400, push: 22, color: '#ff5f95' }
};

function fighter(x, name, colors, face) { return { x, y: floor, vx: 0, vy: 0, crouch: false, health: 100, name, colors, face, attack: null, hurt: 0, combo: 0, comboTimer: 0, aiCooldown: 700, flash: 0, wins: 0 }; }
let player, cpu;
function reset() { player = fighter(255, 'RYU', ['#eae5d8', '#d93642', '#172d53'], 1); cpu = fighter(840, 'VOLT', ['#35275d', '#64e6e5', '#e9bd48'], -1); gameOver = false; document.querySelector('#result').hidden = true; }
reset();

addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['w','a','s','d','u','i','o','j','k','l','enter'].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'enter' && gameOver) reset();
  if (!gameOver && attacks[k] && !player.attack && player.hurt <= 0) startAttack(player, attacks[k]);
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
document.querySelector('#sound').onclick = () => { muted = !muted; document.querySelector('#sound').textContent = `SOUND: ${muted ? 'OFF' : 'ON'}`; };

function startAttack(f, a) { f.attack = { ...a, left: a.duration, landed: false }; tone(a.damage < 8 ? 230 : a.damage < 13 ? 160 : 100, .05); }
function tone(freq, len) { if (muted) return; const ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = freq; g.gain.setValueAtTime(.035, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + len); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + len); }
function hit(attacker, defender) {
  const a = attacker.attack; if (!a || a.landed) return;
  const distance = Math.abs(attacker.x - defender.x);
  if (distance < a.reach + 45 && a.left < a.duration * .62 && a.left > a.duration * .25) {
    a.landed = true; defender.health = Math.max(0, defender.health - a.damage); defender.hurt = 180; defender.vx = attacker.face * a.push;
    attacker.combo = attacker.comboTimer > 0 ? attacker.combo + 1 : 1; attacker.comboTimer = 1250; defender.flash = 130; shake = 10;
    message = attacker === player ? `${attacker.combo} HIT COMBO!` : 'COUNTER!'; messageTime = 550; burst(defender.x, defender.y - 135, a.color);
    tone(55, .09);
    if (defender.health <= 0) finish(attacker);
  }
}
function finish(winner) { gameOver = true; winner.wins++; document.querySelector('#resultText').textContent = winner === player ? 'YOU WIN' : 'K.O.'; document.querySelector('#result').hidden = false; }
function burst(x, y, color) { for(let i=0;i<17;i++) sparks.push({x,y,vx:(Math.random()-.5)*10,vy:(Math.random()-.5)*10-2,life:400,color}); }
function update(f, enemy, dt, isCPU) {
  f.hurt = Math.max(0, f.hurt - dt); f.flash = Math.max(0, f.flash - dt); f.comboTimer = Math.max(0, f.comboTimer - dt); if (!f.comboTimer) f.combo = 0;
  if (f.attack) { f.attack.left -= dt; hit(f, enemy); if (f.attack.left <= 0) f.attack = null; }
  if (!isCPU) {
    let move = 0;
    if (keys.has('a')) move--;
    if (keys.has('d')) move++;
    f.crouch = keys.has('s') && f.y >= floor;
    if (!f.attack && !f.hurt) f.vx += move * .7 * (f.crouch ? .55 : 1);
    if (keys.has('w') && f.y >= floor) f.vy = -13;
  }
  else { f.aiCooldown -= dt; const d = enemy.x - f.x; if (!f.attack && !f.hurt) { if (Math.abs(d) > 118) f.vx += Math.sign(d) * .38; else if (f.aiCooldown <= 0) { startAttack(f, [attacks.u, attacks.i, attacks.j, attacks.k, attacks.l][Math.floor(Math.random()*5)]); f.aiCooldown = 520 + Math.random()*900; } } }
  f.vx *= .80;
  f.vy += .7;
  f.y = Math.min(floor, f.y + f.vy);
  if (f.y >= floor) f.vy = 0;
  f.x = Math.max(60, Math.min(W - 60, f.x + f.vx)); f.face = enemy.x > f.x ? 1 : -1;
}
function rect(x,y,w,h,c) { ctx.fillStyle=c; ctx.fillRect(x,y,w,h); }
function drawFighter(f) {
  const x=f.x, y=f.y, dir=f.face, kicking=f.attack?.name.includes('KICK'), punching=f.attack?.name.includes('PUNCH'), extend=f.attack && f.attack.left < f.attack.duration*.72 && f.attack.left > f.attack.duration*.25;
  ctx.save(); ctx.translate(x,y); ctx.scale(dir, f.crouch ? .78 : 1); if(f.hurt) ctx.translate(Math.sin(performance.now()/20)*4,0);
  // shadow and feet
  ctx.fillStyle='#07101dcc'; ctx.beginPath(); ctx.ellipse(0,8,52,12,0,0,Math.PI*2); ctx.fill();
  rect(-35,-63,25,67,f.colors[2]); rect(10,-63,25,67,f.colors[2]); rect(-42,0,37,10,'#101727'); rect(8,0,37,10,'#101727');
  // torso, belt, head
  rect(-38,-165,76,105,f.colors[0]); rect(-42,-103,84,14,f.colors[1]);
  ctx.fillStyle='#cf9b75'; ctx.beginPath(); ctx.arc(0,-200,30,0,Math.PI*2); ctx.fill(); rect(-30,-226,60,14,f.colors[1]); rect(-43,-221,17,8,f.colors[1]);
  // arms / legs
  const arm = extend && punching ? 82 : 38; rect(28,-155,arm,20,f.colors[0]); rect(25+arm,-158,20,26,'#cf9b75'); rect(-66,-155,31,20,f.colors[0]);
  if(kicking && extend) { rect(25,-67,100,22,f.colors[2]); rect(118,-64,28,17,'#101727'); }
  else { rect(30,-70,32,19,f.colors[2]); }
  if(f.flash) { ctx.globalAlpha=.5; rect(-65,-240,130,245,'#fff'); }
  ctx.restore();
  if(f.combo >= 2) { ctx.fillStyle='#fff0a6'; ctx.font='900 20px sans-serif'; ctx.fillText(`${f.combo} HIT`, x-28,y-278); }
}
function bar(x, y, f, color, reverse = false) {
  const innerWidth = 432;
  const healthWidth = innerWidth * (f.health / 100);
  ctx.fillStyle = '#07101e';
  ctx.fillRect(x, y, 440, 28);
  ctx.fillStyle = color;
  ctx.fillRect(reverse ? x + 4 + innerWidth - healthWidth : x + 4, y + 4, healthWidth, 20);
  ctx.strokeStyle = '#fff0bc';
  ctx.strokeRect(x, y, 440, 28);
  ctx.fillStyle = '#fff';
  ctx.font = '900 18px sans-serif';
  ctx.fillText(f.name, x, y - 9);
}
function drawScene() { const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#132a54');g.addColorStop(.58,'#ff7b5c');g.addColorStop(.59,'#233355');g.addColorStop(1,'#0b142a');ctx.fillStyle=g;ctx.fillRect(0,0,W,H); // skyline
  for(let i=0;i<19;i++){let x=i*70+(i%3)*11,h=75+(i*37%110);rect(x,floor-h,55,h,'#162746'); for(let j=0;j<4;j++) rect(x+8+j*12,floor-h+14+(j%2)*25,5,9,'#f0c25a');}
  ctx.strokeStyle='#6bd7dd55';ctx.lineWidth=2;for(let i=-5;i<12;i++){ctx.beginPath();ctx.moveTo(W/2,floor);ctx.lineTo(i*130,H);ctx.stroke();} ctx.fillStyle='#111a32';ctx.fillRect(0,floor,W,H-floor);
}
function loop(t) { let dt=Math.min(32,t-last||16);last=t; if(!gameOver){update(player,cpu,dt,false);update(cpu,player,dt,true);} for(const s of sparks){s.x+=s.vx;s.y+=s.vy;s.vy+=.25;s.life-=dt;}sparks=sparks.filter(s=>s.life>0);messageTime-=dt;shake=Math.max(0,shake-dt*.04);
  ctx.save();ctx.translate((Math.random()-.5)*shake,0);drawScene();bar(42,36,player,'#4ad9ff');bar(618,36,cpu,'#ff5964',true);ctx.fillStyle='#f4df8b';ctx.font='30px Black Ops One, Impact';ctx.fillText('99',520,61);drawFighter(player);drawFighter(cpu);for(const s of sparks){ctx.globalAlpha=s.life/400;ctx.fillStyle=s.color;ctx.fillRect(s.x,s.y,5,5);}if(messageTime>0){ctx.globalAlpha=Math.min(1,messageTime/150);ctx.fillStyle='#fff1b1';ctx.font='34px Black Ops One, Impact';ctx.fillText(message,W/2-100,145);}ctx.restore();requestAnimationFrame(loop); }
requestAnimationFrame(loop);
