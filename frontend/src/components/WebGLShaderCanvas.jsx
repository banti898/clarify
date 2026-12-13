import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useTheme } from 'next-themes';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform float uMode; // 0.0 = light hero, 1.0 = dark hero/footer

  uniform vec3 uColorBg;
  uniform vec3 uColorMid;
  uniform vec3 uColorGlow;
  uniform vec3 uColorRay;
  uniform vec3 uColorAccent;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  float rayStrength(vec2 raySource, vec2 rayRefDirection, vec2 coord, float seedA, float seedB, float speed) {
    vec2 sourceToCoord = coord - raySource;
    float cosAngle = dot(normalize(sourceToCoord + vec2(0.0001)), rayRefDirection);
    float dist = length(sourceToCoord);

    float wave = sin(cosAngle * seedA + uTime * speed) * 0.5 + 0.5;
    float wave2 = cos(cosAngle * seedB - uTime * speed * 0.72) * 0.5 + 0.5;
    float beam = pow(max(0.0, cosAngle), 2.4) * (0.45 + 0.55 * wave * wave2);
    float falloff = smoothstep(1.65, 0.05, dist);
    return clamp(beam * falloff, 0.0, 1.0);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 coord = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

    vec2 mouseOffset = (uMouse - 0.5) * vec2(0.18, 0.12);

    float n1 = fbm(coord * 2.1 + vec2(uTime * 0.06, -uTime * 0.04) + mouseOffset);
    float n2 = fbm(coord * 3.4 - vec2(uTime * 0.05, uTime * 0.07) - mouseOffset * 0.5);
    float swirl = smoothstep(0.15, 0.88, n1 * 0.65 + n2 * 0.35);

    vec3 baseCol = mix(uColorBg, uColorMid, swirl);

    vec2 raySource1 = vec2(0.28 * aspect + mouseOffset.x * 0.6, 0.78);
    vec2 rayDir1 = normalize(vec2(-0.32, -0.94));
    float rays1 = rayStrength(raySource1, rayDir1, coord, 18.0, 11.0, 0.85);

    vec2 raySource2 = vec2(-0.22 * aspect - mouseOffset.x * 0.4, 0.85);
    vec2 rayDir2 = normalize(vec2(0.22, -0.97));
    float rays2 = rayStrength(raySource2, rayDir2, coord, 13.0, 21.0, 0.65);

    float totalRays = clamp(rays1 * 0.72 + rays2 * 0.55, 0.0, 1.0);
    totalRays *= (0.7 + 0.3 * n2);

    if (uMode > 1.5) {
      // Dedicated animated mesh-gradient & aurora ribbon shader for Pricing
      float t = uTime * 0.22;
      vec2 warp = vec2(
        fbm(coord * 1.45 + vec2(t * 0.45, -t * 0.32) + mouseOffset * 0.4),
        fbm(coord * 1.65 + vec2(-t * 0.35, t * 0.5) - mouseOffset * 0.35)
      );
      float meshField = fbm(coord * 1.35 + warp * 1.15 - vec2(t * 0.18, 0.0));

      float ribbon1 = exp(-pow((coord.y - 0.12 + 0.26 * sin(coord.x * 2.3 + t * 1.3 + warp.x * 2.1)) * 3.1, 2.0));
      float ribbon2 = exp(-pow((coord.y + 0.18 + 0.22 * cos(coord.x * 1.8 - t * 1.05 + warp.y * 1.9)) * 2.7, 2.0));
      float halo = smoothstep(1.25, 0.05, length(coord - vec2(mouseOffset.x * 1.1, 0.24 + mouseOffset.y * 0.7)));

      vec3 col = mix(uColorBg, uColorMid, smoothstep(0.18, 0.85, meshField));
      col = mix(col, uColorGlow, clamp(ribbon1 * 0.58 + halo * 0.38, 0.0, 1.0));
      col = mix(col, uColorRay, clamp(ribbon2 * 0.46, 0.0, 1.0));

      float highlightStrength = uMode > 2.5 ? 0.24 : 0.16;
      col += uColorAccent * pow(clamp(ribbon1 * 0.65 + ribbon2 * 0.45, 0.0, 1.0), 1.8) * highlightStrength;

      float grain = (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.012;
      col = clamp(col + grain, 0.0, 1.0);
      gl_FragColor = vec4(col, 1.0);
    } else if (uMode < 0.5) {
      float topGlow = smoothstep(0.95, 0.0, length(coord - vec2(mouseOffset.x, 0.35)));
      vec3 col = mix(baseCol, uColorGlow, topGlow * 0.42);
      col = mix(col, uColorRay, totalRays * 0.45);
      col += uColorAccent * pow(totalRays, 2.2) * 0.14;
      gl_FragColor = vec4(col, 1.0);
    } else {
      float horizonGlow = smoothstep(1.1, 0.0, length(coord - vec2(0.0, 0.45) - mouseOffset * 0.4));
      vec3 col = mix(baseCol, uColorGlow, horizonGlow * 0.55);
      col = mix(col, uColorRay, totalRays * 0.62);
      col += uColorAccent * pow(totalRays, 1.9) * 0.32;

      float grain = (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.016;
      col = clamp(col + grain, 0.0, 1.0);
      gl_FragColor = vec4(col, 1.0);
    }
  }
`;

function getShaderPalette(useDarkPalette, isStoneDark, isPricing) {
  if (isPricing) {
    if (isStoneDark) {
      return {
        mode: 3.0,
        bg: '#0c0a09',
        mid: '#1c1917',
        glow: '#292524',
        ray: '#2a3933',
        accent: '#91ffa9',
      };
    }
    return {
      mode: 2.0,
      bg: '#f6fff8',
      mid: '#eaf4f4',
      glow: '#cce3de',
      ray: '#a4c3b2',
      accent: '#91ffa9',
    };
  }
  return {
    mode: useDarkPalette ? 1.0 : 0.0,
    bg: useDarkPalette ? (isStoneDark ? '#0c0a09' : '#151d19') : '#f6fff8',
    mid: useDarkPalette ? (isStoneDark ? '#1c1917' : '#1c2b23') : '#eaf4f4',
    glow: useDarkPalette ? (isStoneDark ? '#292524' : '#385646') : '#cce3de',
    ray: useDarkPalette ? (isStoneDark ? '#57534e' : '#6b9080') : '#a4c3b2',
    accent: useDarkPalette ? (isStoneDark ? '#78716c' : '#2dff5a') : '#91ffa9',
  };
}

function ShaderPlane({ useDarkPalette, isStoneDark, isPricing }) {
  const meshRef = useRef(null);
  const initialConfigRef = useRef(getShaderPalette(useDarkPalette, isStoneDark, isPricing));
  const { size, pointer } = useThree();

  const uniforms = useMemo(() => {
    const start = initialConfigRef.current;
    // Tailwind Stone palette in dark mode: stone-950 (#0c0a09), stone-900 (#1c1917), stone-800 (#292524), stone-600 (#57534e), stone-400 (#a8a29e)
    return {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uMode: { value: start.mode },
      uColorBg: { value: new THREE.Color(start.bg) },
      uColorMid: { value: new THREE.Color(start.mid) },
      uColorGlow: { value: new THREE.Color(start.glow) },
      uColorRay: { value: new THREE.Color(start.ray) },
      uColorAccent: { value: new THREE.Color(start.accent) },
    };
  }, []);

  useEffect(() => {
    if (!meshRef.current) return;
    const p = getShaderPalette(useDarkPalette, isStoneDark, isPricing);
    const u = meshRef.current.material.uniforms;
    u.uMode.value = p.mode;
    u.uColorBg.value.set(p.bg);
    u.uColorMid.value.set(p.mid);
    u.uColorGlow.value.set(p.glow);
    u.uColorRay.value.set(p.ray);
    u.uColorAccent.value.set(p.accent);
  }, [useDarkPalette, isStoneDark, isPricing]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const mat = meshRef.current.material;
    mat.uniforms.uTime.value = state.clock.getElapsedTime();
    mat.uniforms.uResolution.value.set(size.width || 1280, size.height || 720);
    const targetX = pointer.x * 0.5 + 0.5;
    const targetY = pointer.y * 0.5 + 0.5;
    mat.uniforms.uMouse.value.x += (targetX - mat.uniforms.uMouse.value.x) * 0.05;
    mat.uniforms.uMouse.value.y += (targetY - mat.uniforms.uMouse.value.y) * 0.05;
  });

  return (
    <mesh ref={meshRef} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function WebGLShaderCanvas({ variant = 'hero', className = '' }) {
  const containerRef = useRef(null);
  const isPricing = variant === 'pricing';
  const [isInView, setIsInView] = useState(variant === 'hero' || isPricing);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const reducedMotion = usePrefersReducedMotion();

  const useDarkPalette = variant === 'footer' || isDark;

  useEffect(() => {
    if (reducedMotion) return undefined;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { rootMargin: '140px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const fallbackBg = useDarkPalette
    ? isDark
      ? 'radial-gradient(ellipse 80% 70% at 65% 15%, rgba(87, 83, 78, 0.34), transparent 65%), linear-gradient(155deg, #0c0a09 0%, #1c1917 55%, #292524 100%)'
      : 'radial-gradient(ellipse 80% 70% at 65% 15%, rgba(107, 144, 128, 0.35), transparent 65%), linear-gradient(155deg, #151d19 0%, #1c2b23 55%, #2a3933 100%)'
    : 'radial-gradient(ellipse 75% 60% at 50% 0%, rgba(204, 227, 222, 0.65), transparent 70%), linear-gradient(180deg, #f6fff8 0%, #eaf4f4 100%)';

  const fallback = (
    <div
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        background: fallbackBg,
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    />
  );

  // Respect prefers-reduced-motion: skip WebGL Canvas & render static CSS gradient
  if (reducedMotion) {
    return fallback;
  }

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <div
        ref={containerRef}
        className={className}
        style={{
          position: 'absolute',
          inset: 0,
          background: fallbackBg,
          pointerEvents: 'none',
        }}
        aria-hidden="true"
      >
        <Canvas
          dpr={[1, 1.25]}
          frameloop={isInView ? 'always' : 'never'}
          gl={{ antialias: false, powerPreference: 'high-performance', alpha: true }}
          camera={{ position: [0, 0, 1] }}
          style={{ width: '100%', height: '100%', display: 'block' }}
        >
          <ShaderPlane useDarkPalette={useDarkPalette} isStoneDark={isDark} isPricing={isPricing} />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
