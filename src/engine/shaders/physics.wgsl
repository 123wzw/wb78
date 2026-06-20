@group(0) @binding(0) var<storage, read_write> positions: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> velocities: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read_write> phases: array<f32>;
@group(0) @binding(3) var<storage, read_write> gridCounters: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read_write> gridCells: array<u32>;

struct Params {
  gravity: f32,
  windX: f32,
  windY: f32,
  particleRadius: f32,
  collisionStrength: f32,
  viscosity: f32,
  waveAmplitude: f32,
  waveFrequency: f32,
  deltaTime: f32,
  particleCount: f32,
  gridResolution: f32,
  gridCellSize: f32,
  canvasWidth: f32,
  canvasHeight: f32,
  time: f32,
  mouseX: f32,
  mouseY: f32,
  mouseRadius: f32,
};

@group(0) @binding(5) var<uniform> params: Params;

const WORKGROUP_SIZE = 256u;
const MAX_PARTICLES_PER_CELL = 64u;

fn hashCell(cellX: u32, cellY: u32) -> u32 {
  let res = u32(params.gridResolution);
  if (cellX >= res || cellY >= res) { return 0xffffffffu; }
  return cellY * res + cellX;
}

fn posToCell(pos: vec2<f32>) -> u32 {
  let cellX = u32(clamp(pos.x / params.gridCellSize, 0.0, params.gridResolution - 1.0));
  let cellY = u32(clamp(pos.y / params.gridCellSize, 0.0, params.gridResolution - 1.0));
  return hashCell(cellX, cellY);
}

@compute @workgroup_size(WORKGROUP_SIZE, 1, 1)
fn clearGrid(@builtin(workgroup_id) wgId: vec3<u32>, @builtin(local_invocation_id) localId: vec3<u32>) {
  let gid = wgId.x * WORKGROUP_SIZE + localId.x;
  let gridSize = u32(params.gridResolution) * u32(params.gridResolution);
  if (gid >= gridSize) { return; }
  atomicStore(&gridCounters[gid], 0u);
}

@compute @workgroup_size(WORKGROUP_SIZE, 1, 1)
fn buildGrid(@builtin(workgroup_id) wgId: vec3<u32>, @builtin(local_invocation_id) localId: vec3<u32>) {
  let gid = wgId.x * WORKGROUP_SIZE + localId.x;
  let count = u32(params.particleCount);
  if (gid >= count) { return; }

  let cellIdx = posToCell(positions[gid]);
  if (cellIdx == 0xffffffffu) { return; }

  let insertIdx = atomicAdd(&gridCounters[cellIdx], 1u);
  if (insertIdx < MAX_PARTICLES_PER_CELL) {
    gridCells[cellIdx * MAX_PARTICLES_PER_CELL + insertIdx] = gid;
  }
}

@compute @workgroup_size(WORKGROUP_SIZE, 1, 1)
fn simulate(@builtin(workgroup_id) wgId: vec3<u32>, @builtin(local_invocation_id) localId: vec3<u32>) {
  let gid = wgId.x * WORKGROUP_SIZE + localId.x;
  let count = u32(params.particleCount);
  if (gid >= count) { return; }

  let pos = positions[gid];
  let vel = velocities[gid];
  let phase = phases[gid];
  let dt = clamp(params.deltaTime, 0.0, 0.033);

  var newVel = vel;

  newVel.y += params.gravity * dt;
  newVel.x += params.windX * dt;
  newVel.y += params.windY * dt;

  let wave1 = sin(pos.x * params.waveFrequency * 0.01 + phase + params.time * 0.001) * params.waveAmplitude;
  let wave2 = sin(pos.y * params.waveFrequency * 0.015 + phase * 1.3 + params.time * 0.0013) * params.waveAmplitude * 0.7;
  newVel.y += (wave1 + wave2) * dt * 60.0;

  let mousePos = vec2<f32>(params.mouseX, params.mouseY);
  let mouseDiff = pos - mousePos;
  let mouseDist = length(mouseDiff);
  if (mouseDist < params.mouseRadius && mouseDist > 0.001) {
    let pushForce = (1.0 - mouseDist / params.mouseRadius) * 800.0;
    newVel += normalize(mouseDiff) * pushForce * dt;
  }

  let res = u32(params.gridResolution);
  let myCellX = u32(clamp(pos.x / params.gridCellSize, 0.0, params.gridResolution - 1.0));
  let myCellY = u32(clamp(pos.y / params.gridCellSize, 0.0, params.gridResolution - 1.0));
  let r = params.particleRadius;
  let r2 = r * 2.0;

  for (var dy: i32 = -1; dy <= 1; dy++) {
    for (var dx: i32 = -1; dx <= 1; dx++) {
      let cx = i32(myCellX) + dx;
      let cy = i32(myCellY) + dy;
      if (cx < 0 || cy < 0 || u32(cx) >= res || u32(cy) >= res) { continue; }

      let cellHash = hashCell(u32(cx), u32(cy));
      let cellCount = min(atomicLoad(&gridCounters[cellHash]), MAX_PARTICLES_PER_CELL);

      for (var k: u32 = 0u; k < cellCount; k++) {
        let otherId = gridCells[cellHash * MAX_PARTICLES_PER_CELL + k];
        if (otherId == gid) { continue; }

        let otherPos = positions[otherId];
        let diff = pos - otherPos;
        let distSq = dot(diff, diff);

        if (distSq < r2 * r2 && distSq > 0.0001) {
          let dist = sqrt(distSq);
          let overlap = r2 - dist;
          let force = (diff / dist) * overlap * params.collisionStrength;
          newVel += force * dt;
        }
      }
    }
  }

  let damping = 1.0 - params.viscosity * dt;
  newVel *= damping;

  let maxSpeed = 1200.0;
  let speed = length(newVel);
  if (speed > maxSpeed) {
    newVel = newVel * (maxSpeed / speed);
  }

  var newPos = pos + newVel * dt;

  let bounce = 0.75;
  let margin = r;
  if (newPos.x < margin) { newPos.x = margin; newVel.x = -newVel.x * bounce; }
  if (newPos.x > params.canvasWidth - margin) { newPos.x = params.canvasWidth - margin; newVel.x = -newVel.x * bounce; }
  if (newPos.y < margin) { newPos.y = margin; newVel.y = -newVel.y * bounce; }
  if (newPos.y > params.canvasHeight - margin) { newPos.y = params.canvasHeight - margin; newVel.y = -newVel.y * bounce; }

  positions[gid] = newPos;
  velocities[gid] = newVel;
  phases[gid] = phase + dt * 0.5;
}
