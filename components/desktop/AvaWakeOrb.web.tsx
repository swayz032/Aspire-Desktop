"use client";

import React, { useEffect, useRef } from 'react';
import { Renderer, Program, Mesh, Triangle, Vec3 } from 'ogl';

// Voice Powered Orb by Isaiah Bjork, supplied for Aspire Depth.
// The existing voice session supplies activity to the original shader.
const vert = `
  precision highp float;
  attribute vec2 position;
  attribute vec2 uv;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const frag = `
  precision highp float;
  uniform float iTime;
  uniform vec3 iResolution;
  uniform float hover;
  uniform float rot;
  uniform float hoverIntensity;
  varying vec2 vUv;

  vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.11369, 0.13787));
    p3 += dot(p3, p3.yxz + 19.19);
    return -1.0 + 2.0 * fract(vec3(
      p3.x + p3.y, p3.x + p3.z, p3.y + p3.z
    ) * p3.zyx);
  }

  float snoise3(vec3 p) {
    const float K1 = 0.333333333;
    const float K2 = 0.166666667;
    vec3 i = floor(p + (p.x + p.y + p.z) * K1);
    vec3 d0 = p - (i - (i.x + i.y + i.z) * K2);
    vec3 e = step(vec3(0.0), d0 - d0.yzx);
    vec3 i1 = e * (1.0 - e.zxy);
    vec3 i2 = 1.0 - e.zxy * (1.0 - e);
    vec3 d1 = d0 - (i1 - K2);
    vec3 d2 = d0 - (i2 - K1);
    vec3 d3 = d0 - 0.5;
    vec4 h = max(0.6 - vec4(
      dot(d0, d0), dot(d1, d1), dot(d2, d2), dot(d3, d3)
    ), 0.0);
    vec4 n = h * h * h * h * vec4(
      dot(d0, hash33(i)), dot(d1, hash33(i + i1)),
      dot(d2, hash33(i + i2)), dot(d3, hash33(i + 1.0))
    );
    return dot(vec4(31.316), n);
  }

  uniform vec3 baseColor1;
  uniform vec3 baseColor2;
  uniform vec3 baseColor3;
  const float innerRadius = 0.6;
  const float noiseScale = 0.65;

  float light1(float intensity, float attenuation, float dist) {
    return intensity / (1.0 + dist * attenuation);
  }

  float light2(float intensity, float attenuation, float dist) {
    return intensity / (1.0 + dist * dist * attenuation);
  }

  vec4 draw(vec2 uv) {
    float ang = atan(uv.y, uv.x);
    float len = length(uv);
    float invLen = len > 0.0 ? 1.0 / len : 0.0;
    float n0 = snoise3(vec3(uv * noiseScale, iTime * 0.5)) * 0.5 + 0.5;
    float r0 = mix(mix(innerRadius, 1.0, 0.4), mix(innerRadius, 1.0, 0.6), n0);
    float d0 = distance(uv, (r0 * invLen) * uv);
    float v0 = light1(1.0, 10.0, d0);
    v0 *= 1.0 - smoothstep(r0, r0 * 1.05, len);
    float cl = cos(ang + iTime * 2.0) * 0.5 + 0.5;
    vec2 pos = vec2(cos(-iTime), sin(-iTime)) * r0;
    float v1 = light2(1.5, 5.0, distance(uv, pos));
    v1 *= light1(1.0, 50.0, d0);
    float v2 = 1.0 - smoothstep(mix(innerRadius, 1.0, n0 * 0.5), 1.0, len);
    float v3 = smoothstep(innerRadius, mix(innerRadius, 1.0, 0.5), len);
    vec3 col = mix(baseColor1, baseColor2, cl);
    col = mix(baseColor3, col, v0);
    col = clamp((col + v1) * v2 * v3, 0.0, 1.0);
    float rimAlpha = max(max(col.r, col.g), col.b);
    float coreAlpha = 1.0 - smoothstep(r0 - 0.025, r0 + 0.025, len);
    vec3 coreColor = vec3(0.029, 0.032, 0.041);
    float visibleCore = coreAlpha * (1.0 - rimAlpha);
    return vec4(col + coreColor * visibleCore, rimAlpha + visibleCore);
  }

  void main() {
    vec2 uv = (vUv - .5) * iResolution.xy / min(iResolution.x, iResolution.y) * 2.0;
    float s = sin(rot);
    float c = cos(rot);
    uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
    uv.x += hover * hoverIntensity * 0.1 * sin(uv.y * 10.0 + iTime);
    uv.y += hover * hoverIntensity * 0.1 * sin(uv.x * 10.0 + iTime);
    gl_FragColor = draw(uv);
  }
`;

const palettes = {
  ava: [[0.231373, 0.509804, 0.964706], [0.298039, 0.760784, 0.913725], [0.062745, 0.147059, 0.6]],
  finn: [[245 / 255, 173 / 255, 40 / 255], [33 / 255, 221 / 255, 178 / 255], [0.5, 0.2, 0.035]],
} as const;

export function VoicePoweredOrb({ getLevel, speaking, palette = 'ava' }: {
  getLevel: () => number;
  speaking: boolean;
  palette?: keyof typeof palettes;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const audio = useRef({ getLevel, speaking });
  audio.current = { getLevel, speaking };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let renderer: Renderer;
    try {
      renderer = new Renderer({
        alpha: true,
        premultipliedAlpha: true,
        dpr: Math.min(2, window.devicePixelRatio || 1),
      });
    } catch {
      return;
    }
    const gl = renderer.gl;
    if (!gl) return;
    gl.clearColor(0, 0, 0, 0);
    const geometry = new Triangle(gl);
    const [baseColor1, baseColor2, baseColor3] = palettes[palette];
    const uniforms = {
      baseColor1: { value: new Vec3(...baseColor1) },
      baseColor2: { value: new Vec3(...baseColor2) },
      baseColor3: { value: new Vec3(...baseColor3) },
      iTime: { value: 0 },
      iResolution: { value: new Vec3(1, 1, 1) },
      hover: { value: 0 },
      rot: { value: 0 },
      hoverIntensity: { value: 0 },
    };
    const program = new Program(gl, { vertex: vert, fragment: frag, uniforms });
    const mesh = new Mesh(gl, { geometry, program });
    container.appendChild(gl.canvas);
    const resize = () => {
      renderer.setSize(container.clientWidth, container.clientHeight);
      uniforms.iResolution.value.set(gl.canvas.width, gl.canvas.height, 1);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let lastTime = 0;
    let intensity = 0;
    const update = (now: number) => {
      const elapsed = lastTime ? Math.min(.05, (now - lastTime) * .001) : 0;
      lastTime = now;
      const { getLevel: read, speaking: replying } = audio.current;
      const voiceLevel = Math.max(replying ? .45 : 0, Math.min(1, read() || 0));
      intensity += (voiceLevel - intensity) * .12;
      if (!reducedMotion.matches) {
        uniforms.iTime.value += elapsed;
        uniforms.rot.value += elapsed * intensity * 2.4;
        uniforms.hover.value = Math.min(intensity * 2, 1);
        uniforms.hoverIntensity.value = intensity * .8;
      }
      renderer.render({ scene: mesh });
      if (!gl.isContextLost()) gl.canvas.dataset.ready = 'true';
      frame = requestAnimationFrame(update);
    };
    const showFallback = () => { delete gl.canvas.dataset.ready; };
    gl.canvas.addEventListener('webglcontextlost', showFallback);
    frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      gl.canvas.removeEventListener('webglcontextlost', showFallback);
      gl.canvas.remove();
      geometry.remove();
      program.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [palette]);
  return <div ref={containerRef} className="depth-ava-wake-orb" aria-hidden="true" />;
}
