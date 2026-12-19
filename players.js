import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, sqrt, PI } = Math
const V = THREE.Vector3
const up = new V(0, 1, 0)
const down = new V(0, -1, 0)
const white = 0xfffcf0, ink = 0x161930, shoe = 0x202747
const teams = [
  { main: 0xff582e, dark: 0xa32922, light: 0xffbc54, letter: 'S' },
  { main: 0x1454d4, dark: 0x0d308b, light: 0x46d6ff, letter: 'H' }
]
const complexions = [0xf5b280, 0xdd8956, 0xa95c3f, 0xf9c395, 0xbe7241, 0x814633]
const uniform = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })
const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34 })
const library = new Map()

// Elliptical cross sections, from the bottom up. Each row is y, width
// radius, depth radius and optional shift along z.
function loft(rows, sides = 16) {
  const pos = [], index = []
  for (const [y, rx, rz = rx, z = 0] of rows) {
    const start = pos.length / 3
    for (let i = 0; i < sides; i++) {
      const a = i * PI * 2 / sides
      pos.push(rx * sin(a), y, rz * cos(a) + z)
      const p = start + i, q = start + (i + 1) % sides
      if (start) index.push(p - sides, q - sides, p, q - sides, q, p)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

// Bake all fabrics, seams and equipment on a rigid part into one draw.
// Players of the same club share geometry except for faces and numbers.
class Part {
  pieces = []

  add(color, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g.deleteAttribute('uv')
    g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z)
    const c = new THREE.Color(color)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.pieces.push(g)
  }

  oval(color, x, y, z, w, h, d, rx, ry, rz) {
    this.add(color, new THREE.SphereGeometry(1, 12, 8).scale(w, h, d), x, y, z, rx, ry, rz)
  }

  bar(color, x, y, z, w, h, d, rx, ry, rz) {
    this.add(color, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz)
  }

  band(color, y, r, height, depth = r) {
    this.add(color, new THREE.CylinderGeometry(r, r, height, 16, 1, true).scale(1, 1, depth / r), 0, y)
  }
}

function attach(parent, key, build, material = uniform) {
  if (!library.has(key)) {
    const p = new Part()
    build(p)
    library.set(key, mergeGeometries(p.pieces))
  }
  const mesh = new THREE.Mesh(library.get(key), material)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

// Block lettering wrapped onto the cap and both sides of the jersey.
const glyphs = {
  S: '111/100/111/001/111', H: '101/101/111/101/101',
  0: '111/101/101/101/111', 1: '010/110/010/010/111',
  2: '111/001/111/100/111', 3: '111/001/111/001/111',
  4: '101/101/111/001/001', 5: '111/100/111/001/111',
  6: '111/100/111/101/111', 7: '111/001/001/001/001',
  8: '111/101/111/101/111', 9: '111/101/111/001/111'
}

function lettering(p, value, x, y, unit, surface, front = 1) {
  const text = String(value)
  for (let n = 0; n < text.length; n++) {
    const rows = glyphs[text[n]]?.split('/')
    if (!rows) continue
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 3; i++) {
        if (rows[j][i] !== '1') continue
        const u = x + front * (i - 1 + (n - (text.length - 1) / 2) * 4) * unit
        const v = y + (2 - j) * unit
        const z = surface(u, v)
        const slope = (surface(u - 0.002, v) - surface(u + 0.002, v)) / 0.004
        const rise = (surface(u, v + 0.002) - surface(u, v - 0.002)) / 0.004
        p.bar(white, u, v, z, unit * 1.05 * Math.hypot(1, slope), unit * 1.05 * Math.hypot(1, rise),
          0.006, Math.atan(rise), Math.atan(slope))
      }
    }
  }
}

function head(p, skin, hair) {
  p.add(skin, loft([
    [-0.228,0.01,0.01,0.05],[-0.217,0.11,0.135,0.04],[-0.18,0.195,0.185,0.025],
    [-0.12,0.242,0.222,0.012],[-0.04,0.261,0.24],[0.09,0.267,0.245],
    [0.21,0.225,0.213],[0.26,0,0]
  ], 24))
  p.oval(hair, 0, -0.002, -0.082, 0.273, 0.231, 0.209)
  for (const s of [-1, 1]) {
    p.oval(skin, s*0.255, -0.062, 0, 0.051, 0.065, 0.045)
    p.oval(hair, s*0.239, 0.028, 0.079, 0.038, 0.096, 0.066, 0.1)
    p.oval(ink, s*0.104, -0.043, 0.217, 0.028, 0.047, 0.018, 0, s*0.4)
    p.oval(white, s*0.104 - 0.005, -0.026, 0.235, 0.008, 0.01, 0.005)
    p.oval(hair, s*0.108, 0.023, 0.222, 0.062, 0.014, 0.009, 0, s*0.4, s*0.21)
    p.oval(ink, s*0.145, -0.106, 0.193, 0.046, 0.012, 0.009, 0, s*0.57, s*0.06)
  }
  p.oval(skin, 0, -0.099, 0.233, 0.031, 0.022, 0.024)
  p.oval(0x713729, 0, -0.155, 0.222, 0.032, 0.006, 0.005)
  for (const s of [-1,1]) {
    p.oval(0x713729, s*0.031, -0.15, 0.22, 0.014, 0.005, 0.005, 0, s*0.13, s*0.52)
  }
}

function cap(p, team, helmet) {
  const { main, dark, light, letter } = team
  const dome = loft([
    [0.039,0.23,0.24],
    [0.041,0.28,0.278],[0.062,0.299,0.298],[0.14,0.298,0.297],
    [0.215,0.28,0.281],[0.274,0.239,0.241],[0.32,0.178,0.18],
    [0.349,0.096,0.1],[0.359,0,0]
  ], 24)
  if (helmet) {
    const v = dome.attributes.position
    for (let i=0; i<v.count; i++) {
      if (v.getY(i) < 0.1) v.setY(i, v.getY(i) + 0.145*Math.min(0, cos(i*PI/12)))
    }
    dome.computeVertexNormals()
  } else p.band(dark, 0.063, 0.3, 0.018)
  p.add(main, dome)
  p.oval(ink, 0, 0.059, 0.231, 0.268, 0.022, 0.219, 0.063)
  p.oval(main, 0, 0.069, 0.231, 0.269, 0.024, 0.219, 0.06)
  lettering(p, letter, 0, 0.18, 0.032,
    (x,y) => 0.301 - 1.8*x*x - 0.22*Math.max(0,y-0.14) - 0.45*Math.max(0,y-0.215))
  if (helmet) {
    for (const s of [-1, 1]) {
      p.oval(main, s*0.265, -0.01, 0.008, 0.057, 0.165, 0.115, -0.12)
      p.oval(dark, s*0.317, -0.052, 0, 0.009, 0.04, 0.04)
      p.oval(ink, s*0.324, -0.052, 0, 0.006, 0.024, 0.024)
      p.oval(dark, s*0.267, 0.226, -0.041, 0.012, 0.017, 0.068, -0.12, 0, s*0.4)
    }
  } else {
    p.oval(light, 0, 0.358, 0, 0.032, 0.014, 0.032)
    for (const s of [-1, 1]) {
      p.oval(dark, s*0.186, 0.244, 0.181, 0.012, 0.012, 0.012)
      p.oval(dark, s*0.186, 0.244, -0.181, 0.012, 0.012, 0.012)
    }
  }
  p.bar(white, 0, 0.113, -0.298, 0.072, 0.034, 0.005)
  p.bar(light, 0.017, 0.113, -0.301, 0.029, 0.025, 0.005)
}

function jersey(p, team, number, skin) {
  const { main, dark, light, letter } = team
  p.oval(0xe4e8f1, 0, -0.001, 0, 0.212, 0.133, 0.154)
  p.band(ink, 0.053, 0.21, 0.052, 0.157)
  p.bar(0xf4cc7c, 0, 0.054, 0.158, 0.078, 0.041, 0.012)
  p.bar(ink, 0, 0.054, 0.168, 0.05, 0.022, 0.01)
  p.add(main, loft([
    [0.066,0.204,0.152],[0.095,0.222,0.167],[0.14,0.205,0.151],
    [0.27,0.23,0.16],[0.412,0.261,0.17],[0.465,0.247,0.159],
    [0.505,0.204,0.136],[0.54,0.105,0.088],[0.54,0,0]
  ], 24))
  p.band(dark, 0.516, 0.147, 0.029, 0.123)
  p.band(light, 0.533, 0.13, 0.014, 0.108)
  p.add(skin, new THREE.CylinderGeometry(0.112, 0.102, 0.155, 12), 0, 0.576)
  p.bar(dark, 0, 0.298, 0.159, 0.019, 0.365, 0.008, 0.063)
  for (let j=0; j<5; j++) p.oval(white, 0, 0.145+0.075*j, 0.155+0.0046*j, 0.009, 0.009, 0.006)
  const surface = (x,y) => (0.16+0.068*(y-0.27))*sqrt(1-(x/(0.23+0.21*(y-0.27)))**2)
  lettering(p, number, 0, 0.301, 0.043, (x,y) => -surface(x,y) - 0.002, -1)
  lettering(p, letter, 0.118, 0.362, 0.027, (x,y) => surface(x,y) + 0.002)
}

function mitt(p) {
  const leather = 0xbc5726, seam = 0x64301d, trim = 0xf49b48
  p.oval(seam, 0, 0.035, 0, 0.164, 0.159, 0.096)
  p.oval(leather, 0, 0.044, 0.019, 0.154, 0.145, 0.091)
  p.oval(0x8a411f, 0, 0.054, 0.064, 0.107, 0.111, 0.051)
  p.oval(leather, -0.125, 0.079, 0.085, 0.058, 0.14, 0.069, 0.16, 0, 0.45)
  for (let j=0; j<4; j++) {
    const x = j*0.063 - 0.039, y = 0.17 - 3*x*x
    p.oval(leather, x, y, 0.013, 0.044, 0.134, 0.058, 0.24, 0, -3*x)
    p.oval(trim, x, y+0.043, 0.07, 0.04, 0.011, 0.014, 0, 0, -4*x)
    p.oval(seam, x, y+0.046, -0.032, 0.04, 0.011, 0.014, 0, 0, -4*x)
  }
  p.oval(seam, -0.095, 0.16, 0.047, 0.062, 0.092, 0.018, 0, 0, 0.42)
  p.bar(seam, 0,-0.047,-0.069,0.191,0.066,0.042)
  p.bar(trim, 0,-0.047,-0.094,0.075,0.036,0.012)
}

function bat(p) {
  p.add(0xffce82, loft([
    [-0.165,0],[-0.162,0.039],[-0.138,0.038],[-0.132,0.023],
    [0.15,0.023],[0.45,0.04],[0.61,0.051],[0.844,0.051],[0.859,0.049],[0.867,0.038],[0.868,0]
  ]))
  p.band(ink, 0.01, 0.026, 0.283)
  p.band(0xfb502c, 0.152, 0.027, 0.017)
  p.band(0xbf6740, 0.66, 0.052, 0.025)
  p.band(ink, 0.705, 0.052, 0.043)
  p.band(0xbf6740, 0.749, 0.052, 0.012)
}

function sleeve(p, team) {
  p.add(team.main, loft([
    [-0.239,0.084],[-0.21,0.098],[-0.108,0.1],[-0.034,0.105],
    [0.012,0.103],[0.054,0.087],[0.086,0.05],[0.095,0]
  ], 12))
  p.band(white, -0.18, 0.102, 0.023)
  p.band(team.light, -0.207, 0.1, 0.012)
  p.add(ink, loft([[-0.349,0],[-0.326,0.054],[-0.29,0.076],[-0.22,0.082]], 12))
}

function wrist(p, team) {
  p.add(ink, loft([[-0.296,0.059],[-0.18,0.062],[-0.079,0.078],[0,0.075]],12))
  p.band(team.main, -0.218, 0.07, 0.083)
  p.band(white, -0.218, 0.071, 0.014)
}

function thigh(p, team, side) {
  p.add(0xf8f7f5, loft([
    [-0.438,0],[-0.395,0.077],[-0.35,0.098],[-0.28,0.096],
    [-0.16,0.11],[-0.04,0.119],[0.029,0.116],[0.062,0.091]
  ],12))
  p.bar(team.main, side*0.11, -0.151, 0, 0.009, 0.35, 0.022, 0, 0, -side*0.074)
}

function shin(p, team) {
  p.add(ink, loft([[-0.36,0.06],[-0.235,0.067],[-0.142,0.082],[0,0.084]],12))
  p.band(team.main, -0.187, 0.083, 0.051)
  p.band(white, -0.234, 0.077, 0.015)
  p.add(0xf8f7f5, loft([[-0.129,0.08],[-0.115,0.102],[-0.083,0.108],[0,0.096]],12))
}

function cleat(p, team) {
  p.add(0xc2cee1, loft([
    [-0.088,0,0,0.049],[-0.084,0.09,0.169,0.049],[-0.058,0.096,0.177,0.049]
  ], 12))
  p.add(shoe, loft([
    [-0.058,0.096,0.177,0.049],[-0.005,0.097,0.17,0.043],[0.034,0.086,0.133,0.014],
    [0.057,0.079,0.093,-0.015],[0.06,0,0]
  ], 12))
  for (const s of [-1, 1]) {
    p.oval(team.main, s*0.087, -0.015, 0.057, 0.012, 0.018, 0.078, 0.29)
    p.bar(white, 0, 0.043+s*0.008, 0.101-s*0.021, 0.093, 0.009, 0.016, 0.32)
  }
}

function mask(p) {
  p.oval(ink, 0, -0.19, 0.206, 0.17, 0.058, 0.04)
  for (const s of [-1, 1]) {
    p.bar(shoe, s*0.194, -0.071, 0.202, 0.042, 0.26, 0.05, 0, s*0.45, -s*0.18)
    p.bar(ink, s*0.05, -0.076, 0.31, 0.014, 0.28, 0.014, 0.16)
    for (let j = 0; j < 3; j++) {
      p.bar(ink, s*0.105, j ? -0.029-j*0.061 : 0.042, 0.252, 0.242, 0.017, 0.017, 0, s*0.49)
    }
  }
}

function padding(p) {
  for (let i = 0; i < 5; i++) {
    p.oval(shoe, 0, 0.135+i*0.079, 0.155, 0.157+i*0.018, 0.057, 0.054)
  }
  for (const s of [-1,1]) p.oval(ink, s*0.211, 0.476, 0.087, 0.107, 0.09, 0.111)
}

function shadow() {
  const g = new THREE.RingGeometry(0, 1, 24, 5)
  const rgba = []
  const position = g.getAttribute('position')
  for (let i=0; i<position.count; i++) {
    const r = Math.hypot(position.getX(i), position.getY(i))
    rgba.push(0.015, 0.014, 0.037, 0.36 * (1-r*r)**3)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4))
  g.rotateX(-PI / 2)
  const m = new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, depthWrite: false })
  return new THREE.Mesh(g,m)
}

const contact = shadow()
const axis = new V(), bend = new V(), joint = new V(), delta = new V()

function aim(mesh, start, end, length) {
  delta.subVectors(end, start)
  mesh.position.copy(start)
  mesh.scale.y = delta.length() / length
  mesh.quaternion.setFromUnitVectors(down, delta.normalize())
}

// The endpoints are the pose constraints. A two-link solve keeps both
// hands on the bat and both feet planted even as the shoulders rotate.
function limb(upper, lower, start, end, pole, length) {
  axis.subVectors(end, start)
  const d = axis.length()
  axis.normalize()
  bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize()
  const height = sqrt(Math.max(0, length*length - d*d/4))
  joint.lerpVectors(start, end, 0.5).addScaledVector(bend, height)
  aim(upper, start, joint, length)
  aim(lower, joint, end, length)
}

function smooth(x, start, end) {
  const u = Math.max(0, Math.min(1, (x-start)/(end-start)))
  return u*u*(3-2*u)
}

function makeSide(root, side, team, skin) {
  const key = team.letter
  return {
    side,
    upper: attach(root, 'sleeve'+key, p => sleeve(p,team)),
    lower: attach(root, 'wrist'+key, p => wrist(p,team)),
    hand: attach(root,'hand'+skin,p => {
      p.oval(skin, 0, 0, 0, 0.075, 0.084, 0.076)
      p.oval(skin, 0, 0.043, 0.042, 0.066, 0.039, 0.048)
    }),
    battingGlove: attach(root,'battingGlove'+key,p => {
      p.oval(white, 0, 0, 0, 0.072, 0.084, 0.073)
      p.oval(team.dark, 0, 0.035, 0.057, 0.043, 0.032, 0.024)
    }),
    thigh: attach(root,'thigh'+key+side,p => thigh(p,team,side)),
    shin: attach(root,'shin'+key,p => shin(p,team)),
    foot: attach(root,'cleat'+key,p => cleat(p,team)),
    palm: new V(),
  }
}

export function makePlayer(team, number) {
  const style = teams[team], id = Math.abs(Number(number) || 0) % 100
  const skin = complexions[(id+team*2)%complexions.length]
  const hair = id%4 === 0 ? 0x563432 : 0x291b29
  const root = new THREE.Group()
  const body = attach(root, 'body'+style.letter+id, p => jersey(p,style,id,skin))
  const chestPad = attach(body,'chest',padding)
  const face = attach(root,'face'+skin+hair,p => head(p,skin,hair))
  const hat = attach(face, 'cap'+team,p => cap(p,style,false))
  const helmet = attach(face,'helmet'+team,p => cap(p,style,true),gloss)
  const cage = attach(face,'cage',mask)
  const glove = attach(root,'mitt',mitt)
  const club = attach(root,'bat',bat,gloss)
  const shade = contact.clone()
  shade.position.y = 0.014
  root.add(shade)
  const right = makeSide(root,-1,style,skin)
  const left = makeSide(root,1,style,skin)
  const sides = [right,left]
  const origin = new V(), pole = new V(), barrel = new V()

  function update(pose = 'idle', time = 0, progress = 0, offense = false) {
    const batting = pose === 'batter' || pose === 'swing'
    const sliding = pose === 'slide', running = pose === 'run'
    const pitching = pose === 'pitch', throwing = pose === 'throw'
    const catcher = pose === 'catcher', portrait = pose === 'portrait'
    const catching = pose === 'catch', cheering = pose === 'cheer'
    const attack = offense || batting || sliding
    club.visible = batting
    helmet.visible = attack || catcher
    hat.visible = !helmet.visible
    cage.visible = chestPad.visible = catcher
    glove.visible = !attack
    const pulse = sin(2.9*time + id*1.4)
    const stride = 14.5*time + id
    const p = progress
    const swing = pose === 'swing' ? p : 0
    const release = pitching ? 0.72 : 0.55
    const wind = smooth(p, 0, release-0.18)
    const drive = smooth(p, release-0.23, release)
    const finish = smooth(p, release, 1)
    const lift = sin(PI*smooth(p, 0.045, 0.62))
    let y = 0.77 + 0.007*pulse, z = 0
    let yaw = 0, lean = 0.055, roll = 0, look = 0, nod = 0
    let stance = 0.196, hipYaw = 0
    const l = left.palm, r = right.palm
    l.set(0.341,y+0.02,0.237)
    r.set(-0.314,y-0.077,0.145)
    glove.rotation.set(0.19,-0.42,-0.53)

    if (batting) {
      const touch = smooth(swing,0.06,0.45)
      const follow = smooth(swing,0.45,1)
      const load = sin(PI*smooth(swing,0,0.34))
      yaw = 1.32 + 0.86*touch + 0.97*follow - 0.12*load
      hipYaw = 1.61 + 0.56*touch + 0.44*follow
      look = 2.91 - 0.28*touch + 0.23*follow
      nod = 0.085 + 0.25*touch - 0.3*follow
      lean = 0.152 - 0.08*follow
      roll = -0.06 - 0.11*touch + 0.2*follow
      y = 0.713 + 0.008*pulse - 0.026*load + 0.055*follow
      z = 0.028 + 0.068*load - 0.15*touch
      // Angular speed peaks at contact. Let the barrel continue through
      // the plate even as the grip changes direction.
      const u = Math.min(1, swing / 0.45)
      const v = Math.max(0, (swing - 0.45) / 0.55)
      const a = PI/2 - 2.62*(1-u*u) + 3.2*(2*v-v*v)
      const elevation = 0.948 + 0.034*pulse - 1.033*touch + 0.92*follow
      barrel.set(sin(a)*cos(elevation),sin(elevation),cos(a)*cos(elevation))
      club.quaternion.setFromUnitVectors(up, barrel)
      club.position.set(0.264 + 0.311*touch - 0.745*follow + 0.093*sin(PI*follow),
        y+0.624-0.321*touch+0.309*follow, 0.338+0.055*load-0.42*touch-0.361*follow-0.126*sin(PI*follow))
      l.copy(club.position).addScaledVector(barrel,-0.066)
      r.copy(club.position).addScaledVector(barrel,0.066)
    } else if (pitching || throwing) {
      const reach = pitching ? 1 : 0.67
      yaw = -1.12*wind + 1.36*drive + 0.65*finish
      hipYaw = yaw*0.62
      lean = 0.04 - 0.12*wind + 0.35*drive + 0.42*finish
      roll = -0.078*wind + 0.09*drive
      y = 0.76 - 0.072*drive - 0.061*finish
      z = reach*(-0.078*wind + 0.219*drive + 0.083*finish)
      l.set(0.068 + 0.235*wind - 0.094*drive, 1.19 + 0.056*wind - 0.314*drive,
        0.327+0.355*wind-0.527*drive+z)
      r.set(-0.043-0.38*wind+0.153*drive+0.61*finish,
        1.178+0.366*wind+0.186*drive-0.969*finish,
        0.293-0.732*wind+0.839*drive+0.028*finish)
      glove.rotation.set(0.06, -0.5, 0.4*wind-1.32*drive)
    } else if (running) {
      y = 0.699 + 0.066*sin(stride)**2
      lean = 0.246
      yaw = 0.26*sin(stride)
      hipYaw = -yaw*0.48
      roll = 0.067*cos(stride)
      for (const {side,palm} of sides) {
        const phase = -side*sin(stride)
        palm.set(side*0.303, y+0.174+0.177*phase, 0.146+0.387*phase)
      }
      glove.rotation.set(0.33,-1.13,-1.15)
    } else if (sliding) {
      y = 0.173
      lean = -0.951
      roll = -0.133
      l.set(0.456,0.11,-0.57)
      r.set(-0.5,0.396,-0.015)
      nod = -0.14
    } else if (catcher) {
      stance = 0.311
      y = 0.393 + 0.008*pulse
      lean = 0.205
      z = -0.133
      l.set(0.035, 0.791+0.015*pulse, 0.51)
      r.set(-0.279, 0.473, -0.29)
      glove.rotation.set(-0.12,-0.09,0.343)
    } else if (cheering) {
      y = 0.761 + 0.14*Math.max(0,sin(7*time))
      roll = sin(7*time)*0.098
      nod = -0.225
      l.set(0.46,y+0.932,0.11)
      r.set(-0.412,y+0.988,0.137)
    } else if (catching) {
      y = 0.624
      lean = 0.251
      stance = 0.345
      l.set(0.056, 0.934, 0.657)
      r.set(-0.129, 0.897, 0.582)
      glove.rotation.set(-0.223,-0.07,0.32)
    } else if (portrait) {
      yaw = -0.26
      lean = 0
      roll = -0.017
      nod = -0.035
      l.set(0.278,1.2+0.014*pulse,0.34)
      r.set(0.026,1.063,0.29)
      glove.rotation.set(-0.176,-0.23,-0.217)
    } else if (pose === 'ready') {
      stance = 0.291
      y -= 0.085
      lean = 0.248
      l.set(0.176,y+0.032,0.478)
      r.set(-0.199,y+0.039,0.384)
      glove.rotation.set(0.08,-0.273,0.94)
    }
    body.position.set(0,y,z)
    body.rotation.set(lean,yaw,roll,'YXZ')
    face.position.set(0,0.801,0.023).applyQuaternion(body.quaternion).add(body.position)
    face.rotation.set(nod,look,roll*0.45,'YXZ')
    glove.position.copy(l)
    shade.scale.set(sliding ? 0.52 : 0.55, 1, sliding ? 1 : 0.38)

    for (const {side:s,upper,lower,palm,hand,battingGlove,thigh,shin,foot} of sides) {
      hand.visible = !attack && s < 0
      battingGlove.visible = attack
      hand.position.copy(palm)
      battingGlove.position.copy(palm)
      if (batting) battingGlove.quaternion.copy(club.quaternion)
      else battingGlove.quaternion.identity()
      origin.set(s*0.218,0.432,0).applyQuaternion(body.quaternion).add(body.position)
      pole.set(s*0.68,-0.78,-0.71)
      if (batting) pole.set(0.23,-0.96,-s*0.84)
      if ((pitching || throwing) && s < 0) pole.set(-1,0.13,-0.32)
      limb(upper,lower,origin,palm,pole,0.299)

      let footYaw = s*0.17, toe = 0
      foot.position.set(s*stance,0.088,0)
      if (batting) {
        foot.position.set(s > 0 ? 0.034 : -0.043,0.088,-s*0.328)
        footYaw += 1.577 + (s > 0 ? 0.27 : 0.61*smooth(swing,0.22,0.69))
        if (s > 0) foot.position.y += 0.083*sin(PI*smooth(swing,0,0.364))
      } else if (running) {
        const lift = Math.max(0,s*cos(stride))
        foot.position.set(s*0.112,0.089+0.138*lift+0.13*Math.max(0,-s*sin(stride)),0.362*s*sin(stride))
        toe = 0.48*lift-0.43*s*sin(stride)
      } else if (sliding) {
        foot.position.set(s*0.136,0.114,s > 0 ? 0.695 : 0.377)
        toe = -1.08
      } else if (pitching || throwing) {
        if (s > 0) {
          foot.position.x -= 0.157*lift
          foot.position.y += lift*(pitching ? 0.35 : 0.075)
          foot.position.z = 0.162*lift+drive*(pitching ? 0.49 : 0.32)
        } else {
          foot.position.y += finish*0.34
          foot.position.z = -0.27*wind
          toe = 0.67*finish
        }
      } else if (cheering) foot.position.y += y-0.761
      foot.rotation.set(toe,footYaw,0,'YXZ')
      origin.set(s*0.106,-0.005,0).applyAxisAngle(up,hipYaw).add(body.position)
      pole.set(sin(hipYaw)+s*(catcher ? 0.98 : 0.21),sliding ? 1 : 0,cos(hipYaw))
      limb(thigh,shin,origin,foot.position,pole,0.35)
    }
  }

  update()
  return { root, update }
}
