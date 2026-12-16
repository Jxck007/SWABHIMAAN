import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { smooth, REWARD_OPEN_MS, REWARD_BOX_FADE_START, REWARD_BOX_GONE } from './reward-motion';

type Phase = 'sealed' | 'opening' | 'revealed';

export function GiftMedia({ phase, reduced, onReady }: { phase: Phase; reduced: boolean; onReady: (ready: boolean) => void }) {
  const [ready, setReady] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const phaseRef = useRef(phase);
  const requestOpening = useRef<() => void>(() => {});
  phaseRef.current = phase;

  useEffect(() => {
    const node = host.current;
    if (!node || reduced) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';
    renderer.domElement.addEventListener('webglcontextlost', handleLoss);
    node.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 30);
    camera.position.set(3.65, 2.45, 5.30);
    camera.position.setLength(6.6);
    camera.lookAt(0, 0.08, 0);

    const sky = new THREE.HemisphereLight(0xfff3df, 0x234631, 2.05);
    const key = new THREE.DirectionalLight(0xffefcb, 3.3);
    key.position.set(-3, 6, 4);
    const rim = new THREE.DirectionalLight(0xd5e7be, 1.7);
    rim.position.set(4, 2, -3);
    scene.add(sky, key, rim);
    const gift = new THREE.Group();
    gift.position.y = -0.25;
    scene.add(gift);

    const green = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.60 });
    const lidColor = new THREE.MeshStandardMaterial({ color: 0xd71938, roughness: 0.54 });
    const interior = new THREE.MeshStandardMaterial({ color: 0x6d1225, roughness: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xf5c518, metalness: 0.28, roughness: 0.36, side: THREE.DoubleSide });
    function part(parent: THREE.Group, material: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
    }

    const base = new THREE.Group(), lid = new THREE.Group();
    gift.add(base, lid);
    part(base, interior, 1.74, 0.10, 1.74, 0, -0.90, 0);
    for (const side of [-1, 1]) {
      part(base, green, 1.76, 1.64, 0.095, 0, -0.13, side * 0.8325);
      part(base, green, 0.095, 1.64, 1.57, side * 0.8325, -0.13, 0);
      part(base, gold, 0.27, 1.64, 0.018, 0, -0.13, side * 0.88);
      part(base, gold, 0.018, 1.64, 0.27, side * 0.88, -0.13, 0);
    }
    part(lid, lidColor, 1.86, 0.25, 1.86, 0, 0, 0);
    part(lid, gold, 1.865, 0.018, 0.27, 0, 0.134, 0);
    part(lid, gold, 0.27, 0.018, 1.865, 0, 0.134, 0);
    for (const side of [-1, 1]) {
      part(lid, gold, 0.27, 0.25, 0.018, 0, 0, side * 0.938);
      part(lid, gold, 0.018, 0.25, 0.27, side * 0.938, 0, 0);
      const geometry = new THREE.BufferGeometry();
      const points: number[] = [], indices: number[] = [];
      for (let i = 0; i <= 36; i++) {
        const t = (i / 36) * Math.PI * 2;
        const x = side * (1 - Math.cos(t)) * 0.28;
        const y = 0.18 + Math.pow(Math.sin(t / 2), 1.5) * 0.23 + Math.sin(t) * 0.09;
        const z = Math.sin(t) * 0.09 + side * x * 0.06;
        const twist = Math.sin(t + side * 0.6) * 0.38;
        for (const edge of [-1, 1]) points.push(x, y + edge * 0.075 * twist, z + edge * 0.075);
        if (i < 36) {
          const k = i * 2;
          indices.push(k,k+1,k+2,k+1,k+3,k+2);
        }
      }
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      lid.add(new THREE.Mesh(geometry,gold));
    }
    part(lid, gold, 0.20, 0.11, 0.19, 0, 0.19, 0);

    let started = 0;
    let frame = 0;
    let lastPhase: Phase = 'sealed';
    let running = true;
    function handleLoss() { running = false; setReady(false); onReady(false); }
    function render(now: number) {
      if (!running) return;
      const next = phaseRef.current;
      if (next === 'opening' && lastPhase !== 'opening') started = now;
      lastPhase = next;
      const openMs = started ? now - started : 0;
      const tuck = smooth(openMs / 115);
      const pop = smooth((openMs - 110) / 260);
      const coast = smooth((openMs - 370) / 390);
      gift.scale.setScalar(1 - 0.045 * tuck + 0.045 * pop);
      lid.position.set(0.26 * pop + 1.02 * coast, 0.785 - 0.015 * tuck + 0.89 * pop - 0.14 * coast, -0.38 * pop - 0.35 * coast);
      lid.rotation.set(-0.12 * tuck - 0.41 * pop - 0.70 * coast, 0.56 * pop + 0.49 * coast, -0.45 * pop - 0.78 * coast);
      renderer.domElement.style.opacity = String(1 - smooth((openMs / REWARD_OPEN_MS - REWARD_BOX_FADE_START) / (REWARD_BOX_GONE - REWARD_BOX_FADE_START)));
      if (next !== 'revealed') renderer.render(scene, camera);
      if (next === 'opening') frame = requestAnimationFrame(render);
    }
    const resize = () => {
      const width = Math.max(1, node.clientWidth), height = Math.max(1, node.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (phaseRef.current === 'sealed') render(performance.now());
    };
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    resize();
    requestOpening.current = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); };
    setReady(true);
    onReady(true);
    frame = requestAnimationFrame(render);
    return () => {
      running = false;
      requestOpening.current = () => {};
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleLoss);
      scene.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
      [green, lidColor, interior, gold].forEach(material => material.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      onReady(false);
    };
  }, [onReady, reduced]);

  useEffect(() => { if (phase === 'opening') requestOpening.current(); }, [phase]);

  if (reduced) return null;
  return <div ref={host} data-testid={ready ? 'reward-gift-3d' : undefined} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 3 }} />;
}
