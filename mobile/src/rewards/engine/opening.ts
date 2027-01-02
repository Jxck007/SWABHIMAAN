import * as THREE from 'three';
import { sampleIdleShake } from './entrance';
import { CARD_REVEAL, createRevealCard, reviewEase, sampleRevealCard, settleSpring } from './revealCard';
import {
  BOX,
  BODY_TOP,
  LID_BOTTOM,
  LID_CENTER,
  LID_TOP,
  writeRibbon,
  AURA_VERT,
  AURA_FRAG,
  premultipliedBlend
} from './giftScene';

const clamp01 = (v: any) => Math.min(1, Math.max(0, v));
const smooth = (t: any) => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};
const easeOut = (t: any) => 1 - Math.pow(1 - clamp01(t), 3);
const easeIn = (t: any) => Math.pow(clamp01(t), 3);
const lerp = (a: any, b: any, t: any) => a + (b - a) * t;

export const TIMES = {
  fly: 0, // Arrival is owned by the approved entrance.
  wall: 0.32,
  wallDur: 0.32,
  lidArms: 0.62,
  lidDur: 0.36,
  bow: 0.94,
  charge: 0.87,
  pop: 1.29,
  reveal: CARD_REVEAL.settle
};
export const OPEN_END = TIMES.pop + TIMES.reveal;

export const createOpening = (gift: any, options: { neutralCard?: boolean; cardFace?: string } = {}) => {
  const { scene, root, camera, look, lid, bow, arms, body } = gift;
  const renderer = gift.getRenderer();
  const card = options.neutralCard ? createRevealCard(root, {}, options.cardFace) : null;
  // The subtle backdrop replaces the source's foreground particle field.
  if (options.neutralCard) gift.sparks.visible=false;
  // Prime the depth buffer with just the front-most surface. Without this,
  // the inside walls show through the fading outside walls of the hollow box.
  const depthMaterial = new THREE.MeshDepthMaterial({colorWrite:false});
  const bodyDepth = new THREE.Mesh(body.geometry,depthMaterial);
  bodyDepth.renderOrder=-1;
  bodyDepth.visible=false;
  body.add(bodyDepth);
  const syncPaper = (alpha:number) => {
    const material=gift.bodyPaper;
    const translucent=alpha<1;
    bodyDepth.visible=translucent && alpha>0;
    if(material.transparent!==translucent) {
      material.transparent=translucent;
      material.depthWrite=!translucent;
      material.needsUpdate=true;
    }
    material.opacity=alpha;
    const cover=gift.lidPaper;
    if(cover.transparent!==translucent) {
      cover.transparent=translucent;
      cover.needsUpdate=true;
    }
    cover.opacity=alpha;
  };
  const extras: any = [];
  let plan: any = null;

  const seam = gift.seam;

  const flash = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.ShaderMaterial({
      vertexShader: AURA_VERT,
      fragmentShader: AURA_FRAG,
      uniforms: { uColor: { value: new THREE.Vector3(...look.core) }, uOpacity: { value: 0 } },
      ...premultipliedBlend,
      depthTest: false
    })
  );
  flash.renderOrder = 5;
  flash.visible = false;
  scene.add(flash);
  extras.push(flash);

  const retract = arms.map((arm: any) => {
    const build = (rest: any) => {
      const lengths = [0];
      for (let i = 1; i < rest.length; i += 1) lengths.push(lengths[i - 1] + rest[i].p.distanceTo(rest[i - 1].p));
      const work = rest.map((s: any) => ({ p: s.p.clone(), n: s.n.clone(), t: s.t.clone(), w: s.w }));
      return { rest, lengths, total: lengths[lengths.length - 1], work };
    };
    return { lid: build(arm.rest.lidArm), wall: build(arm.rest.wallArm) };
  });

  const writeTrim = (path: any, geometry: any, visible: any) => {
    const { rest, lengths, total, work } = path;
    const n = rest.length;
    const length = Math.max(0.0005, Math.min(total, visible));
    let i0 = 0;
    for (let i = 0; i < n; i += 1) {
      const s = (length * i) / (n - 1);
      while (i0 < n - 2 && lengths[i0 + 1] < s) i0 += 1;
      const span = lengths[i0 + 1] - lengths[i0] || 1;
      const u = clamp01((s - lengths[i0]) / span);
      const out = work[i];
      out.p.lerpVectors(rest[i0].p, rest[i0 + 1].p, u);
      out.n.lerpVectors(rest[i0].n, rest[i0 + 1].n, u).normalize();
      out.t.lerpVectors(rest[i0].t, rest[i0 + 1].t, u).normalize();
      if (visible < total) {
        const tail = clamp01(1 - (length - s) / 0.09);
        out.p.addScaledVector(out.n, 0.05 * tail * tail);
        out.n.addScaledVector(out.t, -0.9 * tail * tail).normalize();
      }
    }
    writeRibbon(geometry, work);
  };

  // The box has already arrived. Keep the post-tap camera anchored.
  const frameAt = () => plan.from;

  const applyFrame = (frame: any) => {
    camera.aspect = 1;
    camera.setViewOffset(frame.size, frame.size, -frame.x, -frame.y, plan.width, plan.height);
    camera.updateProjectionMatrix();
    const scale = (frame.size * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    gift.sparks.material.uniforms.uScale.value = scale;
  };

  const warmables = [flash];
  const center = new THREE.Vector3();
  const toCam = new THREE.Vector3();

  const render = (t: any) => {
    applyFrame(frameAt());
    const time = plan.time + t;
    gift.idle(time, 1);
    if (typeof plan.heading === 'number') root.rotation.y = plan.heading;
    // If tapped during the invitation hop, ease back to the resting plane
    // while the tap acknowledgement plays. Never spin the entire package.
    const touch = clamp01(t / 0.19);
    gift.gift.position.y += (plan.fromLift ?? 0) * (1 - smooth(t / 0.23))
      - 0.021 * Math.sin(Math.PI * touch) ** 2;

    const shakeCharge = clamp01((t - 0.45) / (TIMES.pop - 0.45));
    const charge = clamp01((t - TIMES.charge) / (TIMES.pop - TIMES.charge));
    const rattle = Math.pow(shakeCharge, 1.35);
    const popped = t >= TIMES.pop;
    const freq = 46 + shakeCharge * 18;
    if (!popped) {
      gift.gift.position.x = 0.055 * rattle * Math.sin(t * freq);
      gift.shadow.position.x = gift.gift.position.x * 0.6;
      gift.gift.position.y -= 0.038 * rattle * Math.sin(Math.PI * shakeCharge);
      gift.gift.rotation.z += 0.115 * rattle * Math.sin(t * freq + 0.4);
      gift.gift.rotation.x += 0.046 * rattle * Math.sin(t * (freq - 7) + 1.1);
      lid.position.y += 0.072 * rattle * Math.abs(Math.sin(t * 36));
      lid.rotation.x += 0.11 * rattle * Math.sin(t * 44);
      lid.rotation.z += 0.105 * rattle * Math.sin(t * 38 + 1);
    } else {
      const tp = t - TIMES.pop;
      const settle = 1 - smooth(tp / 0.14);
      gift.gift.position.x = 0.055 * Math.sin(TIMES.pop * 64) * settle;
      gift.shadow.position.x = gift.gift.position.x * 0.6;
      // The lid pops up and tips back behind the opening, then leaves with the box.
      const lift = reviewEase(tp / 0.24);
      const tilt = settleSpring((tp - 0.04) / 0.6);
      const { retire } = sampleRevealCard(tp);
      lid.position.set(0.16 * tilt, LID_CENTER + 0.2 * lift + 0.22 * tilt, -0.62 * tilt);
      lid.rotation.set(-1.15 * tilt, 0, -0.16 * tilt);
      lid.scale.setScalar(1 - retire * 0.14);
      lid.visible = retire < 1;
    }
    const glow = popped ? 0 : smooth(charge) * (gift.theme === 'light' ? 0.05 : 0.04);
    gift.bodyPaper.emissive.setRGB(look.glow[0] * glow, look.glow[1] * glow, look.glow[2] * glow);
    gift.lidPaper.emissive.copy(gift.bodyPaper.emissive);
    const flicker = 0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 17);
    seam.material.uniforms.uOpacity.value = popped ? 0 : smooth(charge) * flicker * (gift.theme === 'light' ? 0.52 : 0.66);

    // Release along the actual strips, from the base, across the lid,
    // then into the knot. Never detach a strip as a free-flying fragment.
    const wallPull = easeIn((t - TIMES.wall) / TIMES.wallDur);
    const lidPull = Math.pow(clamp01((t - TIMES.lidArms) / TIMES.lidDur), 2.2);
    const tuck = reviewEase((t - TIMES.bow) / 0.25);
    bow.scale.setScalar(Math.max(0.0001,1-tuck));
    bow.position.y = (LID_TOP + 0.02)*tuck;
    bow.visible = tuck < 1;
    arms.forEach((arm: any, k: number) => {
      const path = retract[k];
      if (wallPull > 0) {
        writeTrim(path.wall, arm.wallGeometry, path.wall.total * (1-wallPull));
        arm.wallMesh.visible = wallPull < 1;
      }
      if (lidPull > 0) {
        writeTrim(path.lid, arm.lidGeometry, path.lid.total * (1-lidPull));
        arm.lidMesh.visible = lidPull < 1;
      }
    });
    const wallEnd = lerp(-BOX.h/2,LID_BOTTOM,wallPull);
    gift.bodyPaper.userData.ao.uRibbonCut.value = popped ? 10 : wallPull > 0 ? wallEnd : -10;
    gift.lidPaper.userData.ao.uRibbonCut.value = lidPull > 0 ? retract[0].lid.total*(1-lidPull) : 10;
    gift.lidPaper.userData.ao.uBowFade.value = 1-tuck;

    const aura = gift.aura.material.uniforms.uOpacity;
    const after = reviewEase((t - TIMES.pop) / 1.25);
    aura.value *= (1 + 0.42 * smooth(charge)) * (1 - after);
    gift.sparks.material.uniforms.uOpacity.value = look.sparkOpacity * (1 - smooth(t / 0.32));
    gift.floor.material.uniforms.uOpacity.value *= (1 + 0.28 * smooth(charge)) * (1 - after);
    gift.shadow.material.opacity *= 1 - after;


    const tfl = (t - TIMES.pop) / 0.6;
    flash.visible = tfl > 0 && tfl < 1;
    if (flash.visible) {
      gift.gift.localToWorld(center.set(0, BODY_TOP, 0));
      toCam.subVectors(camera.position, center).normalize();
      flash.position.copy(center).addScaledVector(toCam, 0.6);
      flash.quaternion.copy(camera.quaternion);
      flash.scale.setScalar(0.45 + 1.5 * easeOut(tfl));
      flash.material.uniforms.uOpacity.value =
        Math.pow(1 - tfl, 2) * (gift.theme === 'light' ? 0.06 : 0.08) * smooth(tfl / 0.08);
    }

    const tp = t - TIMES.pop;
    const { retire } = sampleRevealCard(tp);
    if (tp >= 0) {
      // The base stays anchored while the voucher comes out; it eases down and away as the voucher settles.
      body.scale.setScalar(1 - retire * 0.14);
      body.visible = retire < 1;
      body.castShadow = retire < 0.75;
      syncPaper(1 - reviewEase((retire - 0.17) / 0.83));
      gift.gift.position.y -= retire * 0.24;
    }
    // A continuous camera-axis approach overlaps the box's background exit.
    card?.render(tp,root.rotation.y,camera.quaternion);

    gift.render();
  };

  const warm = () => {
    warmables.forEach((o: any) => {
      o.visible = true;
    });
    const done = renderer.compileAsync
      ? renderer.compileAsync(scene, camera)
      : Promise.resolve(renderer.compile(scene, camera));
    warmables.forEach((o: any) => {
      o.visible = false;
    });
    return done;
  };

  const start = (next: any) => {
    plan = next;
  };

  const renderIdle = (time: number, hintLift = 0) => {
    applyFrame(plan.from);
    // Disable the source's repeating hop; apply a gentle periodic wiggle inviting tap.
    const wiggle = sampleIdleShake(time);
    gift.idle(time, 1);
    gift.gift.position.x = wiggle.x;
    gift.gift.position.y += hintLift + wiggle.lidY * 0.25;
    gift.gift.rotation.z += wiggle.roll;
    gift.gift.rotation.x += wiggle.pitch;
    lid.position.y += wiggle.lidY;
    lid.rotation.z += wiggle.lidTilt;
    gift.shadow.position.x = wiggle.x * 0.6;
    gift.shadow.scale.multiplyScalar(1 - 0.45 * hintLift);
    gift.shadow.material.opacity *= 1 - 2 * hintLift;
    gift.floor.material.uniforms.uOpacity.value *= 1 - 1.45 * hintLift;
    gift.render();
  };

  const reset = () => {
    body.visible = true;
    body.castShadow = true;
    syncPaper(1);
    body.scale.setScalar(1);
    lid.visible = true;
    lid.scale.setScalar(1);
    card?.reset();
    lid.position.set(0, LID_CENTER, 0);
    lid.rotation.set(0, 0, 0);
    bow.visible = true;
    bow.scale.setScalar(1);
    bow.position.set(0, 0, 0);
    bow.rotation.set(0, 0, 0);
    gift.gift.position.x = 0;
    gift.gift.rotation.set(0, 0, 0);
    gift.shadow.position.x = 0;
    arms.forEach((arm: any, k: number) => {
      writeTrim(retract[k].wall, arm.wallGeometry, retract[k].wall.total);
      writeTrim(retract[k].lid, arm.lidGeometry, retract[k].lid.total);
      arm.wallMesh.visible = true;
      arm.lidMesh.visible = true;
    });
    gift.bodyPaper.userData.ao.uRibbonCut.value = -10;
    gift.lidPaper.userData.ao.uRibbonCut.value = 10;
    gift.lidPaper.userData.ao.uBowFade.value = 1;
    gift.bodyPaper.emissive.setRGB(0, 0, 0);
    gift.lidPaper.emissive.setRGB(0, 0, 0);
    flash.visible = false;
  };

  const dispose = () => {
    card?.dispose();
    bodyDepth.removeFromParent();
    depthMaterial.dispose();
    extras.forEach((o: any) => { o.removeFromParent(); o.geometry?.dispose(); o.material?.dispose(); });
  };

  const projectedCardBounds = (width: number, height: number) => {
    if (!card) return null;
    const points: THREE.Vector3[]=[];
    card.mesh.updateWorldMatrix(true,false);
    card.mesh.geometry.computeBoundingBox();
    const {min,max} = card.mesh.geometry.boundingBox!;
    for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) {
      points.push(card.mesh.localToWorld(new THREE.Vector3(x,y,max.z)).project(camera));
    }
    const left=(1+Math.min(...points.map(p=>p.x)))*width/2;
    const right=(1+Math.max(...points.map(p=>p.x)))*width/2;
    const top=(1-Math.max(...points.map(p=>p.y)))*height/2;
    const bottom=(1-Math.min(...points.map(p=>p.y)))*height/2;
    return {left,top,width:right-left,height:bottom-top};
  };

  return { start, render, renderIdle, reset, warm, dispose, frameAt, projectedCardBounds,
    reframe: (width:number,height:number,from:any) => { if(plan) plan={...plan,width,height,from}; } };
};
