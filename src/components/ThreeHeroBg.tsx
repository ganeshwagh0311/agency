import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useTheme } from "../context/ThemeContext";

// ============================================================================
// 1. FLUID WAVE RIBBON SHADERS (MATCHING REFERENCE IMAGE FLOW & CONTOUR)
// ============================================================================
const ribbonVertexShader = `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uLayer; // 0.0 = front ribbon, 1.0 = secondary ribbon
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Normalized progress across ribbon [0.0 to 1.0]
    float u = uv.x;
    float t = uTime * 0.45;
    float layerOffset = uLayer * 1.25;

    // Graceful S-curve wave contour matching the uploaded reference image:
    // Starts gently on center-left, dips into valley (u ~ 0.3),
    // swells into a high glowing crest (u ~ 0.65), then curves down under large sphere (u ~ 0.85)
    float w1 = sin((u * 2.3 - 0.28) * 3.14159 + t + layerOffset) * 1.35;
    float w2 = cos(u * 5.2 - t * 0.4) * 0.35;
    float w3 = sin(u * 1.8 + (uv.y - 0.5) * 0.3 + t * 0.25) * 0.45;

    // Swell envelope: gentler on entry, rising dramatically at center-right
    float swell = smoothstep(0.0, 0.65, u) * 0.85 + 0.35;
    float totalWave = (w1 + w2 + w3) * swell;

    pos.y += totalWave - 0.15;

    // 3D silk ribbon curl & depth undulation
    float zCurl = sin(u * 3.14159 * 2.2 + t * 0.35 + layerOffset) * 1.5;
    zCurl += (uv.y - 0.5) * 1.5 * cos(u * 3.5 + t * 0.25);
    pos.z += zCurl;

    if (uLayer > 0.5) {
      pos.z -= 1.2;
      pos.y += 0.25;
    }

    // Parallax mouse influence
    pos.x += uMouse.x * 0.30;
    pos.y += uMouse.y * 0.20;

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPosition = worldPos.xyz;

    vec4 mvPosition = viewMatrix * worldPos;
    vViewPosition = -mvPosition.xyz;

    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ribbonFragmentShader = `
  uniform float uDark; // 1.0 = Dark Mode, 0.0 = Light Mode
  uniform float uLayer;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPosition;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);

    // Fresnel rim highlight for silky glass translucency
    float fresnel = pow(1.0 - abs(dot(normal, viewDir)), 2.2);

    // Razor-sharp neon crest contour line along top edge
    float crestLine = smoothstep(0.045, 0.0, abs(vUv.y - 0.95));
    float bottomLine = smoothstep(0.035, 0.0, abs(vUv.y - 0.05)) * 0.4;

    // Exact reference color ramp:
    // Left: Electric Cyan (#00f5ff) -> Sky Azure (#0ea5e9)
    // Center: Royal Blue/Violet (#4f46e5 / #7c3aed)
    // Right: Vivid Purple/Magenta (#c026d3 / #ec4899) -> Neon Pink (#f43f5e)
    vec3 cCyan    = vec3(0.0, 0.95, 1.0);
    vec3 cAzure   = vec3(0.08, 0.65, 1.0);
    vec3 cViolet  = vec3(0.48, 0.22, 0.98);
    vec3 cMagenta = vec3(0.92, 0.16, 0.85);
    vec3 cPink    = vec3(1.0, 0.32, 0.82);

    vec3 ribbonColor;
    if (vUv.x < 0.28) {
      float t = vUv.x / 0.28;
      ribbonColor = mix(cCyan, cAzure, smoothstep(0.0, 1.0, t));
    } else if (vUv.x < 0.60) {
      float t = (vUv.x - 0.28) / 0.32;
      ribbonColor = mix(cAzure, cViolet, smoothstep(0.0, 1.0, t));
    } else if (vUv.x < 0.85) {
      float t = (vUv.x - 0.60) / 0.25;
      ribbonColor = mix(cViolet, cMagenta, smoothstep(0.0, 1.0, t));
    } else {
      float t = (vUv.x - 0.85) / 0.15;
      ribbonColor = mix(cMagenta, cPink, smoothstep(0.0, 1.0, t));
    }

    // Smooth feathering at top, bottom, and ends
    float edgeAlpha = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
    // Left entry fade: smoothly fades in so the left hero typography area is clean
    float leftFade = smoothstep(0.0, 0.22, vUv.x);
    float rightFade = smoothstep(1.0, 0.88, vUv.x);
    float shapeAlpha = edgeAlpha * leftFade * rightFade;

    // Dark Mode: glowing luminous silk with electric cyan/magenta highlights
    vec3 darkColor = ribbonColor * 0.85 + fresnel * vec3(0.3, 0.7, 1.0) * 1.5;
    darkColor += crestLine * vec3(0.0, 0.98, 1.0) * 3.2;
    darkColor += bottomLine * ribbonColor * 0.8;
    float darkAlpha = shapeAlpha * (0.60 + fresnel * 0.40) + crestLine * 0.85 * leftFade * rightFade;

    // Light Mode: silky translucent pastel glass
    vec3 lightColor = mix(ribbonColor, vec3(0.96, 0.98, 1.0), fresnel * 0.35);
    lightColor += crestLine * vec3(0.0, 0.85, 1.0) * 2.0;
    float lightAlpha = shapeAlpha * (0.50 + fresnel * 0.35) + crestLine * 0.70 * leftFade * rightFade;

    if (uLayer > 0.5) {
      darkAlpha *= 0.45;
      lightAlpha *= 0.40;
    }

    vec3 finalColor = mix(lightColor, darkColor, uDark);
    float finalAlpha = mix(lightAlpha, darkAlpha, uDark);

    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;

// ============================================================================
// 2. DEDICATED SPHERE SHADER (EXACT LIGHTING FOR DARK & LIGHT MODES)
// ============================================================================
const sphereVertexShader = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPosition;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vec4 mvPosition = viewMatrix * worldPos;
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const sphereFragmentShader = `
  uniform float uDark;       // 1.0 = Dark Mode, 0.0 = Light Mode
  uniform float uSphereType; // 0.0 = Large Hero, 1.0 = Medium (lower), 2.0 = Small (bg), 3.0 = Tiny Bead
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPosition;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPosition);

    // Key light direction: upper-left
    vec3 keyDir = normalize(vec3(-0.55, 0.65, 0.65));
    float NdotL = max(dot(N, keyDir), 0.0);

    // Specular highlight (Blinn-Phong)
    vec3 H = normalize(keyDir + V);
    float spec = pow(max(dot(N, H), 0.0), 38.0);

    // Rim light direction: lower-right (creates signature crescent rim!)
    vec3 rimDir = normalize(vec3(0.80, -0.60, -0.20));
    float rimDot = max(dot(N, rimDir), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

    // ================= DARK MODE SHADING =================
    // Sleek dark obsidian metallic body with cyan specular highlight and
    // intense neon pink / magenta crescent rim glow!
    vec3 darkResult;

    if (uSphereType < 0.5) {
      // 1. Hero Large Sphere
      vec3 obsidianBase = vec3(0.015, 0.03, 0.09);
      vec3 cyanDiffuse = vec3(0.0, 0.85, 1.0) * pow(NdotL, 2.2) * 0.55;
      vec3 specularHighlight = vec3(0.9, 0.98, 1.0) * spec * 2.2;
      vec3 neonPink = vec3(1.0, 0.10, 0.85);
      float pinkCrescent = fresnel * pow(rimDot, 1.1) * 4.2 + fresnel * 0.35;
      vec3 pinkRimGlow = neonPink * pinkCrescent;
      vec3 purpleBounce = vec3(0.35, 0.12, 0.70) * (1.0 - N.y) * 0.25;

      darkResult = obsidianBase + cyanDiffuse + specularHighlight + pinkRimGlow + purpleBounce;
    } else if (uSphereType < 1.5) {
      // 2. Medium Sphere (lower center, below wave)
      vec3 indigoBase = vec3(0.03, 0.05, 0.16);
      vec3 cyanKey = vec3(0.25, 0.65, 1.0) * pow(NdotL, 1.8) * 0.45;
      vec3 specHighlight = vec3(0.9, 0.95, 1.0) * spec * 1.5;
      vec3 purpleRim = vec3(0.85, 0.25, 1.0) * (fresnel * pow(rimDot, 1.1) * 2.8 + fresnel * 0.25);
      darkResult = indigoBase + cyanKey + specHighlight + purpleRim;
    } else if (uSphereType < 2.5) {
      // 3. Small Sphere (background upper)
      vec3 slateBase = vec3(0.02, 0.04, 0.12);
      vec3 blueKey = vec3(0.2, 0.75, 1.0) * pow(NdotL, 1.5) * 0.5;
      vec3 blueRim = vec3(0.4, 0.5, 1.0) * fresnel * 1.8;
      darkResult = slateBase + blueKey + blueRim + vec3(1.0) * spec * 0.9;
    } else {
      // 4. Tiny Bead Sphere (far upper-right)
      vec3 beadBase = vec3(0.04, 0.08, 0.2);
      vec3 beadRim = vec3(0.7, 0.4, 1.0) * fresnel * 2.5;
      darkResult = beadBase + beadRim + vec3(0.0, 0.9, 1.0) * spec * 1.2;
    }

    // ================= LIGHT MODE SHADING =================
    // Pristine pearlescent ceramic white sphere with soft cyan sheen and
    // pastel pink / magenta crescent rim glow!
    vec3 lightResult;

    if (uSphereType < 0.5) {
      // 1. Hero Large Sphere in Light Mode
      vec3 pearlWhite = vec3(0.97, 0.98, 1.0);
      float shadowFalloff = smoothstep(-0.5, 0.6, N.y) * 0.35 + 0.65;
      vec3 body = pearlWhite * shadowFalloff;
      vec3 skySheen = vec3(0.35, 0.72, 1.0) * pow(NdotL, 1.5) * 0.30;
      vec3 lightSpec = vec3(1.0) * spec * 1.4;
      vec3 pastelPink = vec3(0.96, 0.40, 0.85);
      vec3 pinkRim = pastelPink * (fresnel * pow(rimDot, 1.1) * 2.2 + fresnel * 0.2);

      lightResult = body + skySheen + lightSpec + pinkRim;
    } else if (uSphereType < 1.5) {
      // 2. Medium Sphere in Light Mode
      vec3 pearlLilac = vec3(0.94, 0.95, 1.0);
      float shadow = smoothstep(-0.6, 0.6, N.y) * 0.35 + 0.65;
      vec3 body = pearlLilac * shadow;
      vec3 lilacKey = vec3(0.45, 0.55, 0.95) * NdotL * 0.25;
      vec3 lilacRim = vec3(0.85, 0.45, 0.92) * fresnel * 1.5;
      lightResult = body + lilacKey + lilacRim + vec3(1.0) * spec * 0.9;
    } else {
      // 3. Small & Tiny Spheres in Light Mode
      vec3 pearlSky = vec3(0.95, 0.97, 1.0);
      float shadow = smoothstep(-0.6, 0.6, N.y) * 0.35 + 0.65;
      lightResult = pearlSky * shadow + vec3(0.3, 0.6, 0.95) * NdotL * 0.3;
    }

    vec3 finalColor = mix(lightResult, darkResult, uDark);
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

// ============================================================================
// 3. MATHEMATICAL DOTTED WAVEFORM SHADERS (CLEAN STREAM CONTOURS)
// ============================================================================
const particlesVertexShader = `
  uniform float uTime;
  uniform float uDark;
  attribute float aIndex;
  attribute float aTrack; // 0.0 = upper crest stream, 1.0 = lower stream, 2.0 = ambient floating
  attribute float aSize;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float speed = (aTrack == 0.0) ? 0.75 : 0.65;
    // Spaced horizontally on the right side across [0.0, 13.0]
    float x = mod(aIndex * 0.075 + uTime * speed, 13.5) - 0.5;

    // Normalized progress across wave
    float u = clamp((x - 0.0) / 12.0, 0.0, 1.0);
    float t = uTime * 0.45;

    // Harmonic wave profile identical to ribbon wave
    float w1 = sin((u * 2.3 - 0.28) * 3.14159 + t) * 1.35;
    float w2 = cos(u * 5.2 - t * 0.4) * 0.35;
    float w3 = sin(u * 1.8 + t * 0.25) * 0.45;
    float swell = smoothstep(0.0, 0.65, u) * 0.85 + 0.35;
    float waveY = (w1 + w2 + w3) * swell - 0.15;

    float y = waveY;
    float z = sin(u * 3.14159 * 2.2 + t * 0.35) * 1.5;

    if (aTrack == 0.0) {
      // Upper crest stream: arches above the wave crest
      y += 0.55 + sin(x * 0.8 + t * 0.5) * 0.12;
      z += 0.25;
    } else if (aTrack == 1.0) {
      // Lower harmonic stream: flows beneath crest
      y -= 0.65 + cos(x * 0.7 + t * 0.4) * 0.15;
      z -= 0.35;
    } else {
      // Ambient floating data dots
      y += sin(x * 0.5 + t * 0.3) * 1.2;
      z += cos(x * 0.4 + t * 0.2) * 1.8;
    }

    // Color gradient matching reference: Cyan -> Violet -> Magenta
    vec3 cCyan = vec3(0.0, 0.95, 1.0);
    vec3 cViolet = vec3(0.55, 0.22, 0.98);
    vec3 cMagenta = vec3(0.96, 0.18, 0.88);

    if (u < 0.5) {
      vColor = mix(cCyan, cViolet, u * 2.0);
    } else {
      vColor = mix(cViolet, cMagenta, (u - 0.5) * 2.0);
    }

    // Clean fade out on entry (keeping left side clean) and far right
    float edgeFade = smoothstep(-0.2, 1.5, x) * smoothstep(13.2, 10.5, x);
    vAlpha = edgeFade * (uDark > 0.5 ? 0.95 : 0.85);

    vec4 mvPosition = viewMatrix * modelMatrix * vec4(x, y, z, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    gl_PointSize = aSize * (52.0 / -mvPosition.z);
  }
`;

const particlesFragmentShader = `
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uDark;

  void main() {
    float r = length(gl_PointCoord - vec2(0.5));
    if (r > 0.5) discard;

    float core = smoothstep(0.38, 0.08, r);
    float aura = pow(1.0 - r * 2.0, 1.6) * 0.55;
    float intensity = core + aura;

    vec3 darkColor = vColor + intensity * 0.45;
    vec3 lightColor = mix(vColor, vec3(0.1, 0.2, 0.5), 0.12);

    vec3 finalColor = mix(lightColor, darkColor, uDark);
    gl_FragColor = vec4(finalColor, vAlpha * intensity);
  }
`;

// ============================================================================
// 4. PERSPECTIVE FLOOR GRID SHADERS
// ============================================================================
const gridVertexShader = `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const gridFragmentShader = `
  uniform float uDark;
  varying vec3 vWorldPosition;

  void main() {
    vec2 coord = vWorldPosition.xz * 0.95;
    vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
    float line = 1.0 - min(min(grid.x, grid.y), 1.0);

    // Radial distance fade towards vanishing horizon
    float dist = length(vWorldPosition.xz - vec2(5.5, -0.5));
    float alphaFalloff = 1.0 - smoothstep(1.5, 14.0, dist);

    if (alphaFalloff <= 0.001 || line <= 0.001) discard;

    vec3 darkColor = vec3(0.0, 0.88, 1.0);
    vec3 lightColor = vec3(0.35, 0.45, 0.90);

    vec3 finalColor = mix(lightColor, darkColor, uDark);
    float baseAlpha = mix(0.18, 0.26, uDark);

    gl_FragColor = vec4(finalColor, line * alphaFalloff * baseAlpha);
  }
`;

// ============================================================================
// MAIN COMPONENT
// ============================================================================
export function ThreeHeroBg() {
  const mountRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();

  const currentDarkRef = useRef<number>(theme === "dark" ? 1.0 : 0.0);
  const targetDarkRef = useRef<number>(theme === "dark" ? 1.0 : 0.0);

  // Shader material refs
  const ribbonMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const ribbonSecMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const sphereMaterialsRef = useRef<THREE.ShaderMaterial[]>([]);
  const particlesMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const gridMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const bokehMaterialsRef = useRef<THREE.MeshBasicMaterial[]>([]);
  const pinMaterialsRef = useRef<THREE.Material[]>([]);

  // Update targetDark when theme context changes
  useEffect(() => {
    targetDarkRef.current = theme === "dark" ? 1.0 : 0.0;
    const isDark = theme === "dark";

    bokehMaterialsRef.current.forEach((mat) => {
      mat.opacity = isDark ? 0.38 : 0.20;
      mat.needsUpdate = true;
    });

    pinMaterialsRef.current.forEach((mat) => {
      if (mat instanceof THREE.LineBasicMaterial) {
        mat.color.setHex(isDark ? 0x00f0ff : 0x4f46e5);
        mat.opacity = isDark ? 0.60 : 0.40;
        mat.needsUpdate = true;
      } else if (mat instanceof THREE.MeshBasicMaterial) {
        mat.color.setHex(isDark ? 0x00f0ff : 0x6366f1);
        mat.opacity = isDark ? 0.90 : 0.65;
        mat.needsUpdate = true;
      }
    });
  }, [theme]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Scene & Camera Setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 1000);
    camera.position.set(0, 0, 15.5);

    // 2. High-performance WebGL Renderer with Alpha Transparency
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.top = "0";
    renderer.domElement.style.left = "0";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.pointerEvents = "none";

    container.appendChild(renderer.domElement);

    // 3. Primary & Secondary Fluid Wave Ribbons
    // Ribbon is positioned at center-right so left typography area is completely clean
    const ribbonGeo = new THREE.PlaneGeometry(18, 2.7, 240, 36);

    const ribbonUniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uDark: { value: currentDarkRef.current },
      uLayer: { value: 0.0 },
    };

    const ribbonMaterial = new THREE.ShaderMaterial({
      vertexShader: ribbonVertexShader,
      fragmentShader: ribbonFragmentShader,
      uniforms: ribbonUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    ribbonMatRef.current = ribbonMaterial;

    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMaterial);
    ribbonMesh.position.set(5.5, -0.4, 0);
    scene.add(ribbonMesh);

    // Secondary ribbon (layered depth)
    const ribbonSecUniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uDark: { value: currentDarkRef.current },
      uLayer: { value: 1.0 },
    };

    const ribbonSecMaterial = new THREE.ShaderMaterial({
      vertexShader: ribbonVertexShader,
      fragmentShader: ribbonFragmentShader,
      uniforms: ribbonSecUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    ribbonSecMatRef.current = ribbonSecMaterial;

    const ribbonSecMesh = new THREE.Mesh(ribbonGeo, ribbonSecMaterial);
    ribbonSecMesh.position.set(5.5, -0.4, 0);
    scene.add(ribbonSecMesh);

    // 4. Floating 3D Spheres with Custom Shader (Exact Lighting to Reference)
    sphereMaterialsRef.current = [];

    // Main Large Sphere (Upper-Right, cradled right above the wave crest)
    const largeSphereGeo = new THREE.SphereGeometry(1.85, 64, 64);
    const largeSphereMat = new THREE.ShaderMaterial({
      vertexShader: sphereVertexShader,
      fragmentShader: sphereFragmentShader,
      uniforms: {
        uDark: { value: currentDarkRef.current },
        uSphereType: { value: 0.0 },
      },
    });
    sphereMaterialsRef.current.push(largeSphereMat);
    const largeSphere = new THREE.Mesh(largeSphereGeo, largeSphereMat);
    largeSphere.position.set(6.6, 1.95, 1.2);
    scene.add(largeSphere);

    // Medium Sphere (Center-Right Lower, floating in the wave valley)
    const medSphereGeo = new THREE.SphereGeometry(0.76, 48, 48);
    const medSphereMat = new THREE.ShaderMaterial({
      vertexShader: sphereVertexShader,
      fragmentShader: sphereFragmentShader,
      uniforms: {
        uDark: { value: currentDarkRef.current },
        uSphereType: { value: 1.0 },
      },
    });
    sphereMaterialsRef.current.push(medSphereMat);
    const medSphere = new THREE.Mesh(medSphereGeo, medSphereMat);
    medSphere.position.set(2.0, -1.9, 1.6);
    scene.add(medSphere);

    // Small Sphere (Upper Background)
    const smallSphereGeo = new THREE.SphereGeometry(0.38, 32, 32);
    const smallSphereMat = new THREE.ShaderMaterial({
      vertexShader: sphereVertexShader,
      fragmentShader: sphereFragmentShader,
      uniforms: {
        uDark: { value: currentDarkRef.current },
        uSphereType: { value: 2.0 },
      },
    });
    sphereMaterialsRef.current.push(smallSphereMat);
    const smallSphere = new THREE.Mesh(smallSphereGeo, smallSphereMat);
    smallSphere.position.set(4.8, 3.3, -1.8);
    scene.add(smallSphere);

    // Tiny Bead Sphere (Far Upper-Right, matching reference image)
    const tinySphereGeo = new THREE.SphereGeometry(0.18, 24, 24);
    const tinySphereMat = new THREE.ShaderMaterial({
      vertexShader: sphereVertexShader,
      fragmentShader: sphereFragmentShader,
      uniforms: {
        uDark: { value: currentDarkRef.current },
        uSphereType: { value: 3.0 },
      },
    });
    sphereMaterialsRef.current.push(tinySphereMat);
    const tinySphere = new THREE.Mesh(tinySphereGeo, tinySphereMat);
    tinySphere.position.set(8.6, 3.8, -2.0);
    scene.add(tinySphere);

    // 5. Dotted Waveform Particle Streams (Orderly Mathematical Wave Tracks on Right Side)
    const particleCount = 480;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const indices = new Float32Array(particleCount);
    const tracks = new Float32Array(particleCount);
    const sizes = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      indices[i] = i;
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;

      const rand = Math.random();
      if (rand < 0.55) {
        tracks[i] = 0.0;
        sizes[i] = 3.2 + Math.random() * 2.0;
      } else if (rand < 0.90) {
        tracks[i] = 1.0;
        sizes[i] = 2.6 + Math.random() * 1.8;
      } else {
        tracks[i] = 2.0;
        sizes[i] = 2.0 + Math.random() * 1.5;
      }
    }

    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute("aIndex", new THREE.BufferAttribute(indices, 1));
    particleGeo.setAttribute("aTrack", new THREE.BufferAttribute(tracks, 1));
    particleGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

    const particlesMaterial = new THREE.ShaderMaterial({
      vertexShader: particlesVertexShader,
      fragmentShader: particlesFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uDark: { value: currentDarkRef.current },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    particlesMatRef.current = particlesMaterial;

    const particles = new THREE.Points(particleGeo, particlesMaterial);
    scene.add(particles);

    // 6. 3D Perspective Grid Floor on Right Side
    const gridGeo = new THREE.PlaneGeometry(28, 28, 1, 1);
    const gridMaterial = new THREE.ShaderMaterial({
      vertexShader: gridVertexShader,
      fragmentShader: gridFragmentShader,
      uniforms: {
        uDark: { value: currentDarkRef.current },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    gridMatRef.current = gridMaterial;

    const gridMesh = new THREE.Mesh(gridGeo, gridMaterial);
    gridMesh.position.set(5.5, -4.0, -1.5);
    gridMesh.rotation.x = -Math.PI / 2 + 0.28;
    gridMesh.rotation.z = -0.05;
    scene.add(gridMesh);

    // 7. Vertical Data Pins on Grid (Matching Reference)
    const pinGroup = new THREE.Group();
    const pinCoords = [
      { x: 2.2, z: -0.6, h: 2.2 },
      { x: 3.8, z: 0.6, h: 3.1 },
      { x: 5.8, z: -1.8, h: 2.5 },
      { x: 7.2, z: 0.2, h: 3.4 },
      { x: 8.4, z: -1.4, h: 2.0 },
    ];

    const isInitDark = theme === "dark";
    const lineMat = new THREE.LineBasicMaterial({
      color: isInitDark ? 0x00f0ff : 0x4f46e5,
      transparent: true,
      opacity: isInitDark ? 0.60 : 0.40,
    });
    const beaconGeo = new THREE.SphereGeometry(0.08, 16, 16);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: isInitDark ? 0x00f0ff : 0x6366f1,
      transparent: true,
      opacity: isInitDark ? 0.90 : 0.65,
    });
    pinMaterialsRef.current = [lineMat, beaconMat];

    pinCoords.forEach((p) => {
      const linePts = [
        new THREE.Vector3(p.x, -3.9, p.z),
        new THREE.Vector3(p.x, -3.9 + p.h, p.z),
      ];
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
      const lineMesh = new THREE.Line(lineGeo, lineMat);
      pinGroup.add(lineMesh);

      const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
      beaconMesh.position.set(p.x, -3.9 + p.h, p.z);
      pinGroup.add(beaconMesh);
    });
    scene.add(pinGroup);

    // 8. Ambient Soft Bokeh Aura
    bokehMaterialsRef.current = [];

    const bokeh1Geo = new THREE.SphereGeometry(1.6, 24, 24);
    const bokeh1Mat = new THREE.MeshBasicMaterial({
      color: 0x9333ea,
      transparent: true,
      opacity: isInitDark ? 0.38 : 0.20,
    });
    bokehMaterialsRef.current.push(bokeh1Mat);
    const bokeh1 = new THREE.Mesh(bokeh1Geo, bokeh1Mat);
    bokeh1.position.set(8.0, -2.4, 0.5);
    scene.add(bokeh1);

    // 9. Interactive Mouse Parallax
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    // 10. Animation Render Loop
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const elapsedTime = clock.getElapsedTime();

      // Smooth theme morphing (~300ms)
      currentDarkRef.current += (targetDarkRef.current - currentDarkRef.current) * 0.08;
      const curDark = currentDarkRef.current;

      ribbonMaterial.uniforms.uTime.value = elapsedTime;
      ribbonMaterial.uniforms.uDark.value = curDark;

      ribbonSecMaterial.uniforms.uTime.value = elapsedTime;
      ribbonSecMaterial.uniforms.uDark.value = curDark;

      sphereMaterialsRef.current.forEach((mat) => {
        if (mat.uniforms && mat.uniforms.uDark) {
          mat.uniforms.uDark.value = curDark;
        }
      });

      particlesMaterial.uniforms.uTime.value = elapsedTime;
      particlesMaterial.uniforms.uDark.value = curDark;

      gridMaterial.uniforms.uDark.value = curDark;

      // Gentle floating animation
      largeSphere.position.y = 1.95 + Math.sin(elapsedTime * 0.70) * 0.14;
      medSphere.position.y = -1.9 + Math.cos(elapsedTime * 0.65) * 0.16;
      smallSphere.position.y = 3.3 + Math.sin(elapsedTime * 0.50 + 1.0) * 0.12;

      // Parallax smoothing
      targetX += (mouseX - targetX) * 0.05;
      targetY += (mouseY - targetY) * 0.05;

      camera.position.x = targetX * 1.0;
      camera.position.y = targetY * 0.7;
      camera.lookAt(0.5, 0, 0);

      renderer.render(scene, camera);
    };

    animate();

    // 11. Responsive Resize Handler
    const handleResize = () => {
      if (!container) return;
      const newWidth = container.clientWidth || window.innerWidth;
      const newHeight = container.clientHeight || window.innerHeight;

      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();

      renderer.setSize(newWidth, newHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    };

    window.addEventListener("resize", handleResize);

    // 12. Cleanup
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);

      ribbonGeo.dispose();
      ribbonMaterial.dispose();
      ribbonSecMaterial.dispose();
      particleGeo.dispose();
      particlesMaterial.dispose();
      gridGeo.dispose();
      gridMaterial.dispose();
      largeSphereGeo.dispose();
      largeSphereMat.dispose();
      medSphereGeo.dispose();
      medSphereMat.dispose();
      smallSphereGeo.dispose();
      smallSphereMat.dispose();
      tinySphereGeo.dispose();
      tinySphereMat.dispose();
      bokeh1Geo.dispose();
      bokeh1Mat.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
      lineMat.dispose();

      renderer.dispose();
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none z-0">
      {/* Dynamic Ambient Gradient Backdrop matching reference image */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-slate-50 to-indigo-50/30 dark:from-[#020512] dark:via-[#04081c] dark:to-[#0f0926] transition-colors duration-500 pointer-events-none" />

      {/* Atmospheric Radial Glow matching the reference image's right aura */}
      <div className="absolute top-[10%] right-[5%] w-[45rem] h-[45rem] rounded-full bg-gradient-to-br from-indigo-500/10 via-purple-500/15 to-pink-500/15 dark:from-indigo-600/15 dark:via-purple-600/25 dark:to-pink-600/20 blur-[130px] pointer-events-none transition-all duration-500" />

      {/* WebGL Canvas Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        style={{
          maskImage: "linear-gradient(to bottom, black 88%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 88%, transparent 100%)",
        }}
      />
    </div>
  );
}
