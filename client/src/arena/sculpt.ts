import { raster, type V } from './raster';
import type { Team } from '../types';

export type Pose = 'ready' | 'run' | 'throw' | 'hit' | 'fall' | 'down' | 'cheer';
const enamel = {
  human: 0x218aff, orc: 0xea3f24, 'black-orc': 0x84b833, 'imperial-nobility': 0xa862ff,
};
const leather = 0x814428, dark = 0x151925, steel = 0x465465, ivory = 0xffefd0;
const heavy = new Set(['ogre', 'troll', 'black-orc', 'big-un', 'blocker', 'bodyguard']);

export function sculpt(team: Team, role: string, size: number, yaw: number, elevation: number,
  pose: Pose = 'ready', phase = 0, ball = false) {
  const orc = team === 'orc' || team === 'black-orc';
  const noble = team === 'imperial-nobility';
  const big = heavy.has(role);
  const small = role === 'halfling' || role === 'goblin';
  const kit = enamel[team];
  const metal = orc ? 0xd89651 : 0xffbf50;
  const trim = orc ? 0x232836 : ivory;
  const skin = orc ? (team === 'black-orc' ? 0x739143 : 0x97b741) : 0xb8734e;
  const stride = pose === 'run' ? Math.sin(phase*2*Math.PI) : 0;
  const pulse = Math.sin(phase*Math.PI);
  const tackle = pose === 'hit' ? pulse : 0;
  const toss = pose === 'throw' ? pulse : 0;
  const celebrate = pose === 'cheer' ? pulse : 0;
  const fall = pose === 'fall' ? phase : pose === 'down' ? 1 : 0;
  const { mesh, oval, rgba } = raster(size, yaw, elevation, fall);
  const width = big ? 1.12 : small ? .79 : 1;
  const lift = (big ? .04 : small ? -.19 : 0) + Math.abs(stride)*.08 + celebrate*.08 - tackle*.12;
  const reach = tackle*.23 + Math.abs(stride)*.08;
  const chest = 1.19+lift;
  const head = chest + (orc ? .36 : .42);
  const face = reach + (orc ? .24 : .16);

  // Stationary enamel plinth with a turned brass edge and a turf inlay.
  for (const [y,r,c] of [[0,.92,dark],[.046,.91,metal],[.074,.90,kit],[.118,.87,metal],[.14,.825,0x264735]]) {
    mesh([0,y,0],[0,y+.052,0],r,c,'cap',r,.6,true);
  }
  // Separate hips, knees, shins, boots and fitted guards. The planted foot
  // stays on the plinth during the support half of a running cycle.
  for (const s of [-1,1]) {
    const step = stride*s;
    const x = s*width;
    const hip: V = [.19*x,.86+lift,0];
    const knee: V = [.32*x,.565+lift*.54+Math.max(0,step)*.17,.13+s*.12+step*.28];
    const heel: V = [.385*x,.30+Math.max(0,-step)*.22,-.12+s*.18+step*.39];
    mesh(hip,knee,.167*width,trim);
    mesh(knee,heel,.134*width,steel,'cap');
    oval(heel[0],heel[1],heel[2]+.07,.185*width,.14,.268,leather);
    oval(heel[0],heel[1]-.03,heel[2]+.2,.184*width,.118,.184,dark);
    oval(knee[0],knee[1],knee[2]+.035,.173*width,.166,.136,metal);
    oval(knee[0],knee[1]+.018,knee[2]+.063,.155*width,.14,.14,kit);
  }
  oval(0,.86+lift,0,.354*width,.224,.238,dark);
  mesh([0,.87+lift,0],[0,.98+lift,0],.36*width,leather,'cap',.245);
  oval(0,.93+lift,.246,.103,.074,.037,metal);
  oval(0,.93+lift,.27,.055,.043,.028,dark);
  oval(0,chest,reach,.432*width,.33,.281,kit);
  for (const s of [-1,1]) {
    mesh([0,chest-.093,reach+.272],[s*.318*width,chest+.052,reach+.198],.044,metal);
    mesh([0,chest-.16,reach+.238],[s*.26*width,chest-.055,reach+.208],.035,trim);
  }
  oval(0,chest+.016,reach+.28,.063,.086,.032,metal);

  for (const s of [-1,1]) {
    const x = .474*s*width;
    const raise = s === -1 ? toss : 0;
    const swing = stride*s;
    const carry = ball && s === -1;
    const z = reach - swing*.14 + tackle*.13;
    const shoulder: V = [x,chest+.12,z];
    const elbow: V = [x*1.26,chest-.214+raise*.46+celebrate*.49,z-.026-swing*.16];
    const fist: V = [x*(carry ? .81 : 1.235),chest-.17+raise*.82+celebrate*.83+
      (carry ? .15 : 0)+tackle*.25+Math.max(0,-swing)*.18, z+.32-swing*.235+raise*.10+tackle*.27];
    mesh(shoulder,elbow,.154*width,skin);
    mesh(elbow,fist,.145*width,leather,'cap');
    oval(...elbow,.135,.14,.134,steel);
    oval(fist[0],fist[1],fist[2]-.08,.17*width,.164,.135,metal);
    oval(...fist,.158*width,.157,.123,dark);
    for (const finger of [-1,0,1]) {
      oval(fist[0]+.078*finger*width,fist[1]+.02,fist[2]+.098,.052*width,.093,.046,leather);
    }
    if (carry) {
      const [a,b,c] = fist;
      oval(a,b+.13,c+.095,.147,.235,.145,0xb95e2c,.22);
      mesh([a,b+.015,c+.233],[a,b+.233,c+.233],.013,ivory);
      for (const d of [.08,.13,.18]) mesh([a-.055,b+d,c+.236],[a+.055,b+d,c+.236],.012,ivory);
    }

    // Double-flanged shoulders with inset pins. Armour identifies the team
    // from both ends of the pitch, including when the camera is reversed.
    const w = .284*width;
    oval(x,shoulder[1]-.03,z,w,.257*width,w,metal,.96);
    oval(x,shoulder[1]+.012,z,w+.004,.245*width,w+.004,kit,.78);
    oval(x,shoulder[1]+.023,z,.074,.253*width,w+.008,trim);
    for (const i of [-1,1]) oval(x+i*.14,shoulder[1]-.012,z+w*.86,.032,.034,.037,metal);
    if (orc || big) {
      for (const i of [-1,1]) {
        const tip = x+s*(i===-1?.14:.3);
        mesh([x+s*.072,shoulder[1]+.172,z+i*.106],[tip,shoulder[1]+.41,z+i*.156],.082,ivory,'spike');
      }
    }
  }

  // Head, face guard and crest. Different profiles survive small screen sizes.
  oval(0,head,face,.29,.298,.286,orc ? skin : steel);
  oval(0,head+.109,face-.038,.317,.265,.319,orc ? dark : kit,.83);
  oval(0,head+.123,face-.035,.067,.266,.322,orc ? kit : metal);
  oval(0,head+.044,face,.327,.071,.323,metal,.82);
  oval(0,head-.028,face+.198,.246,.087,.12,0x0a1015);
  for (const s of [-1,1]) {
    oval(s*.107,head-.024,face+.302,.057,.024,.021,orc?0xff9033:ivory);
    oval(s*.276,head-.04,face,.065,.138,.105,metal);
    if (orc) {
      mesh([s*.23,head,face],[s*(small?.58:.435),head+.128,face-.034],.096,skin,'spike');
    } else {
      mesh([s*.187,head+.014,face+.278],[s*.131,head-.207,face+.294],.029,trim,'cap');
    }
  }
  if (orc) {
    oval(0,head-.177,face+.222,.245,.155,.159,skin);
    oval(0,head-.154,face+.335,.181,.048,.062,0x33221d);
    oval(0,head-.079,face+.306,.106,.065,.09,skin);
    for (const s of [-1,1]) {
      mesh([s*.139,head-.234,face+.35],[s*.18,head-.052,face+.394],.048,ivory,'spike');
    }
  } else {
    mesh([-.19,head-.118,face+.292],[.19,head-.118,face+.292],.026,metal,'cap');
    mesh([-.14,head-.206,face+.287],[.14,head-.206,face+.287],.026,metal,'cap');
    mesh([0,head+.058,face+.312],[0,head-.205,face+.321],.028,metal,'cap');
  }
  if (noble || role.includes('blitzer') || role === 'thrower') {
    for (const s of [-1,0,1]) {
      mesh([0,head+.32,face],[s*.14,head+.48,face-.28],.092,role === 'thrower' ? metal : 0xdb3129);
      mesh([s*.14,head+.454,face-.24],[s*.16,head+.24,face-.53],.082,role === 'thrower' ? metal : 0xdb3129,'spike');
    }
  }
  return rgba;
}
