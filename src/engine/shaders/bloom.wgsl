@group(0) @binding(0) var sceneTex: texture_2d<f32>;
@group(0) @binding(1) var sceneSampler: sampler;

struct BloomParams {
  canvasWidth: f32,
  canvasHeight: f32,
  bloomThreshold: f32,
  bloomRadius: f32,
  bloomIntensity: f32,
  vignetteStrength: f32,
  time: f32,
  padding0: f32,
};
@group(0) @binding(2) var<uniform> bParams: BloomParams;

@vertex
fn vs_quad(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4<f32> {
  var positions = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(1.0, -1.0),
    vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0),
    vec2<f32>(1.0, -1.0),
    vec2<f32>(1.0, 1.0)
  );
  return vec4<f32>(positions[vi], 0.0, 1.0);
}

fn sampleUV(uv: vec2<f32>) -> vec4<f32> {
  let clamped = clamp(uv, vec2<f32>(0.0), vec2<f32>(1.0));
  return textureSample(sceneTex, sceneSampler, clamped);
}

@fragment
fn fs_bloom(@builtin(position) fragPos: vec4<f32>) -> @location(0) vec4<f32> {
  let uv = fragPos.xy / vec2<f32>(bParams.canvasWidth, bParams.canvasHeight);

  var baseColor = sampleUV(uv);
  var bloom = vec3<f32>(0.0);

  let texelX = 1.0 / bParams.canvasWidth;
  let texelY = 1.0 / bParams.canvasHeight;
  let radius = bParams.bloomRadius;

  let taps = 12;
  for (var i: i32 = 0; i < taps; i++) {
    let angle = f32(i) * 3.14159265 / f32(taps) * 2.0;
    var dir = vec2<f32>(cos(angle), sin(angle));

    for (var j: f32 = 1.0; j <= 4.0; j += 1.0) {
      let offset = dir * radius * (j / 4.0) * vec2<f32>(texelX, texelY) * 6.0;
      let s = sampleUV(uv + offset);
      let bright = max(max(s.r, s.g), s.b) - bParams.bloomThreshold;
      bloom += max(vec3<f32>(0.0), s.rgb) * max(bright, 0.0) * 0.04;
    }
  }

  var finalColor = baseColor.rgb + bloom * bParams.bloomIntensity;

  let vignetteUV = uv - 0.5;
  let vignetteDist = length(vignetteUV * 1.2);
  let vignette = 1.0 - smoothstep(0.4, 0.9, vignetteDist) * bParams.vignetteStrength;
  finalColor *= vignette;

  let grad = mix(vec3<f32>(0.02, 0.03, 0.06), vec3<f32>(0.04, 0.02, 0.08), uv.y * 0.6 + 0.2);
  finalColor = mix(grad, finalColor, baseColor.a + 0.08);

  finalColor = finalColor / (finalColor + vec3<f32>(1.0));
  finalColor = pow(finalColor, vec3<f32>(1.0 / 2.2));

  return vec4<f32>(finalColor, 1.0);
}
