struct VertexInput {
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
};

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) speed: f32,
  @location(2) particlePos: vec2<f32>,
};

@group(0) @binding(0) var<storage, read> positions: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read> velocities: array<vec2<f32>>;

struct RenderParams {
  canvasWidth: f32,
  canvasHeight: f32,
  particleSize: f32,
  bloomIntensity: f32,
  time: f32,
  padding0: f32,
  padding1: f32,
  padding2: f32,
};
@group(0) @binding(2) var<uniform> rParams: RenderParams;

@vertex
fn vs_main(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  let quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(1.0, -1.0),
    vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0),
    vec2<f32>(1.0, -1.0),
    vec2<f32>(1.0, 1.0)
  );

  let corner = quad[input.vertexIndex];
  let idx = input.instanceIndex;
  let pos = positions[idx];
  let vel = velocities[idx];

  out.uv = corner * 0.5 + 0.5;
  out.speed = clamp(length(vel) / 600.0, 0.0, 1.0);
  out.particlePos = pos;

  let ndcX = (pos.x / rParams.canvasWidth) * 2.0 - 1.0;
  let ndcY = 1.0 - (pos.y / rParams.canvasHeight) * 2.0;
  let size = rParams.particleSize * (1.0 + out.speed * 0.5);
  let aspect = rParams.canvasHeight / rParams.canvasWidth;

  out.position = vec4<f32>(
    ndcX + corner.x * size / rParams.canvasWidth * 2.0,
    ndcY + corner.y * size / rParams.canvasHeight * 2.0 * aspect,
    0.0,
    1.0
  );

  return out;
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4<f32> {
  let center = vec2<f32>(0.5, 0.5);
  let dist = distance(input.uv, center);
  if (dist > 0.5) { discard; }

  let softness = 1.0 - smoothstep(0.2, 0.5, dist);
  let glow = pow(1.0 - dist * 2.0, 2.0);

  let speed = input.speed;
  let cyan = vec3<f32>(0.0, 0.83, 1.0);
  let magenta = vec3<f32>(1.0, 0.0, 0.67);
  let gold = vec3<f32>(1.0, 0.84, 0.0);

  var col = mix(cyan, magenta, speed);
  if (speed > 0.7) {
    col = mix(col, gold, (speed - 0.7) / 0.3);
  }

  let coreAlpha = softness * 0.95;
  let glowAlpha = glow * rParams.bloomIntensity * 0.5;

  let finalAlpha = min(coreAlpha + glowAlpha, 1.0);
  let finalCol = col * (coreAlpha + glow * rParams.bloomIntensity);

  return vec4<f32>(finalCol, finalAlpha);
}
