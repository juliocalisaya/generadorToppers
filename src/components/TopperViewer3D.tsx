import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Grid,
  Layers,
  RotateCcw,
} from 'lucide-react';
import type { TopperBuildResult } from '../engine/types';

interface TopperViewer3DProps {
  buildResult: TopperBuildResult | null;
  previewColor: string;
  fondoColor: string;
  isLoadingFont: boolean;
  errorMsg: string | null;
}

type ViewPreset = 'iso' | 'front' | 'top';

export const TopperViewer3D: React.FC<TopperViewer3DProps> = ({
  buildResult,
  previewColor,
  fondoColor,
  isLoadingFont,
  errorMsg,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const textMeshRef = useRef<THREE.Mesh | null>(null);
  const baseMeshRef = useRef<THREE.Mesh | null>(null);
  const stakeMeshesRef = useRef<THREE.Mesh[]>([]);
  const textMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const baseMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const [wireframe, setWireframe] = useState(false);
  const [bedPreview, setBedPreview] = useState(false);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09090b');
    sceneRef.current = scene;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 2000);
    camera.position.set(0, 75, 190);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 20;
    controls.maxDistance = 600;
    controls.target.set(0, 35, 0);
    controls.update();
    controlsRef.current = controls;

    // Studio 3-point lighting
    const ambient = new THREE.AmbientLight('#ffffff', 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#fff8eb', 1.6);
    keyLight.position.set(120, 200, 160);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#cbd5e1', 0.65);
    fillLight.position.set(-140, 80, 100);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#f59e0b', 0.45);
    rimLight.position.set(0, 120, -150);
    scene.add(rimLight);

    // CAD Reference Grid in mm (300mm x 300mm, 10mm major squares)
    const grid = new THREE.GridHelper(300, 30, '#3f3f46', '#1e1e24');
    scene.add(grid);

    // Subtle build-plate plane
    const plateGeo = new THREE.PlaneGeometry(300, 300);
    const plateMat = new THREE.MeshBasicMaterial({
      color: '#111114',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    plateMesh.rotation.x = -Math.PI / 2;
    plateMesh.position.y = -0.05;
    scene.add(plateMesh);

    const textMaterial = new THREE.MeshStandardMaterial({
      color: previewColor,
      roughness: 0.35,
      metalness: 0.2,
      wireframe: false,
    });
    textMaterialRef.current = textMaterial;

    const baseMaterial = new THREE.MeshStandardMaterial({
      color: fondoColor,
      roughness: 0.4,
      metalness: 0.15,
      wireframe: false,
    });
    baseMaterialRef.current = baseMaterial;

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.dispose();
      if (textMeshRef.current) {
        textMeshRef.current.geometry.dispose();
        scene.remove(textMeshRef.current);
      }
      if (baseMeshRef.current) {
        baseMeshRef.current.geometry.dispose();
        scene.remove(baseMeshRef.current);
      }
      for (const sm of stakeMeshesRef.current) {
        sm.geometry.dispose();
        scene.remove(sm);
      }
      stakeMeshesRef.current = [];
      textMaterial.dispose();
      baseMaterial.dispose();
      plateGeo.dispose();
      plateMat.dispose();
      grid.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update material colors and wireframe
  useEffect(() => {
    if (textMaterialRef.current) {
      textMaterialRef.current.color.set(previewColor);
      textMaterialRef.current.wireframe = wireframe;
    }
    if (baseMaterialRef.current) {
      baseMaterialRef.current.color.set(fondoColor);
      baseMaterialRef.current.wireframe = wireframe;
    }
  }, [previewColor, fondoColor, wireframe]);

  // Update topper meshes when geometry or bedPreview changes (dispose old geometries!)
  useEffect(() => {
    const scene = sceneRef.current;
    const textMaterial = textMaterialRef.current;
    const baseMaterial = baseMaterialRef.current;
    if (!scene || !textMaterial || !baseMaterial) return;

    if (textMeshRef.current) {
      scene.remove(textMeshRef.current);
      textMeshRef.current.geometry.dispose();
      textMeshRef.current = null;
    }
    if (baseMeshRef.current) {
      scene.remove(baseMeshRef.current);
      baseMeshRef.current.geometry.dispose();
      baseMeshRef.current = null;
    }
    for (const sm of stakeMeshesRef.current) {
      scene.remove(sm);
      sm.geometry.dispose();
    }
    stakeMeshesRef.current = [];

    if (!buildResult) return;

    let textGeom: THREE.BufferGeometry;
    let baseGeom: THREE.BufferGeometry | null = null;
    let stakeGeoms: THREE.BufferGeometry[] = [];

    if (bedPreview) {
      textGeom = buildResult.exportTextGeometry.clone();
      textGeom.rotateX(-Math.PI / 2);
      textGeom.computeBoundingBox();
      const combinedBox = textGeom.boundingBox!.clone();

      if (buildResult.exportBaseGeometry) {
        baseGeom = buildResult.exportBaseGeometry.clone();
        baseGeom.rotateX(-Math.PI / 2);
        baseGeom.computeBoundingBox();
        combinedBox.union(baseGeom.boundingBox!);
      }

      stakeGeoms = buildResult.exportStakeGeometries.map((sg) => {
        const g = sg.clone();
        g.rotateX(-Math.PI / 2);
        g.computeBoundingBox();
        combinedBox.union(g.boundingBox!);
        return g;
      });

      const yOffset = -combinedBox.min.y;
      textGeom.translate(0, yOffset, 0);
      baseGeom?.translate(0, yOffset, 0);
      for (const g of stakeGeoms) {
        g.translate(0, yOffset, 0);
      }
    } else {
      textGeom = buildResult.viewerTextGeometry.clone();
      baseGeom = buildResult.viewerBaseGeometry
        ? buildResult.viewerBaseGeometry.clone()
        : null;
      stakeGeoms = buildResult.viewerStakeGeometries.map((sg) => sg.clone());
    }

    const textMesh = new THREE.Mesh(textGeom, textMaterial);
    textMesh.castShadow = true;
    textMesh.receiveShadow = true;
    scene.add(textMesh);
    textMeshRef.current = textMesh;

    if (baseGeom) {
      const baseMesh = new THREE.Mesh(baseGeom, baseMaterial);
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      scene.add(baseMesh);
      baseMeshRef.current = baseMesh;
    }

    const stakeMat = baseGeom ? baseMaterial : textMaterial;
    stakeMeshesRef.current = stakeGeoms.map((g) => {
      const m = new THREE.Mesh(g, stakeMat);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    });
  }, [buildResult, bedPreview]);

  const setCameraPreset = (preset: ViewPreset) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const targetY = bedPreview ? 0 : (buildResult?.metrics.altoTotalMm ?? 70) * 0.48;
    const dist = Math.max(130, (buildResult?.metrics.anchoMm ?? 120) * 1.45);

    if (preset === 'front') {
      camera.position.set(0, targetY, dist);
      controls.target.set(0, targetY, 0);
    } else if (preset === 'top') {
      camera.position.set(0, dist * 1.15, 0.01);
      controls.target.set(0, 0, 0);
    } else {
      camera.position.set(dist * 0.45, targetY + dist * 0.45, dist * 0.85);
      controls.target.set(0, targetY, 0);
    }
    controls.update();
  };

  const metrics = buildResult?.metrics;

  return (
    <div className="relative flex-1 h-full bg-zinc-950 overflow-hidden select-none">
      {/* Three.js Canvas Mount */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Top Left Status Pill */}
      <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900/85 border border-zinc-800 backdrop-blur-md text-xs text-zinc-300">
          <Grid className="w-3.5 h-3.5 text-amber-400" />
          <span>Grilla: 10 mm / cuadro</span>
        </div>

        {metrics && (
          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border backdrop-blur-md text-xs font-medium ${
              metrics.islasCount === 1
                ? 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300'
                : 'bg-amber-950/70 border-amber-700/50 text-amber-300'
            }`}
          >
            {metrics.islasCount === 1 ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>1 pieza sólida conectada</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{metrics.islasCount} islas separadas</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Top Right View Controls */}
      <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-zinc-900/85 border border-zinc-800 backdrop-blur-md rounded-lg p-1">
        <button
          type="button"
          onClick={() => setBedPreview((v) => !v)}
          title="Alternar entre vista frontal y cama de impresión (Z=0)"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
            bedPreview
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{bedPreview ? 'En cama (Z=0)' : 'Vista Frontal'}</span>
        </button>

        <div className="w-px h-4 bg-zinc-800 mx-0.5" />

        <button
          type="button"
          onClick={() => setCameraPreset('front')}
          className="px-2 py-1.5 rounded-md text-xs text-zinc-300 hover:bg-zinc-800 transition-colors"
        >
          Frente
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('iso')}
          className="px-2 py-1.5 rounded-md text-xs text-zinc-300 hover:bg-zinc-800 transition-colors"
        >
          3D
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('top')}
          className="px-2 py-1.5 rounded-md text-xs text-zinc-300 hover:bg-zinc-800 transition-colors"
        >
          Planta
        </button>

        <div className="w-px h-4 bg-zinc-800 mx-0.5" />

        <button
          type="button"
          onClick={() => setWireframe((w) => !w)}
          title="Mostrar malla (Wireframe)"
          className={`p-1.5 rounded-md transition-colors ${
            wireframe
              ? 'bg-zinc-700 text-amber-300'
              : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          <Box className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('iso')}
          title="Restablecer cámara"
          className="p-1.5 rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Center Loading / Empty / Error State */}
      {(isLoadingFont || errorMsg || !buildResult) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="px-5 py-3 rounded-xl bg-zinc-900/90 border border-zinc-800 backdrop-blur-md text-sm text-zinc-300 flex items-center gap-2.5">
            {isLoadingFont ? (
              <span>Cargando tipografía...</span>
            ) : errorMsg ? (
              <span className="text-red-400">{errorMsg}</span>
            ) : (
              <span className="text-zinc-400 flex items-center gap-2">
                <Eye className="w-4 h-4 text-zinc-500" />
                Escribí un texto para previsualizar el topper 3D
              </span>
            )}
          </div>
        </div>
      )}

      {/* Bottom Dimensions Summary Bar */}
      {metrics && (
        <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
          <div className="flex flex-wrap items-center gap-4 px-4 py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 backdrop-blur-md text-xs">
            <div>
              <span className="text-zinc-500 block text-[10px] uppercase tracking-wider">
                Medidas Finales (c/ soporte)
              </span>
              <span className="text-zinc-100 font-mono font-semibold text-sm">
                {metrics.anchoMm} × {metrics.altoTotalMm} × {metrics.grosorTotalMm} mm
              </span>
            </div>
            <div className="w-px h-6 bg-zinc-800" />
            <div>
              <span className="text-zinc-500 block text-[10px] uppercase tracking-wider">
                Alto Texto
              </span>
              <span className="text-zinc-200 font-mono">{metrics.altoTextoMm} mm</span>
            </div>
            <div className="w-px h-6 bg-zinc-800" />
            <div>
              <span className="text-zinc-500 block text-[10px] uppercase tracking-wider">
                Malla STL
              </span>
              <span className="text-zinc-200 font-mono">
                {metrics.triangleCount.toLocaleString()} triángulos
              </span>
            </div>
          </div>

          <div className="px-3 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800/80 text-[11px] text-zinc-400">
            Click izq: rotar · Rueda: zoom · Click der: mover
          </div>
        </div>
      )}
    </div>
  );
};

