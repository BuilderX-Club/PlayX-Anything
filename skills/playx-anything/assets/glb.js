// glTF 2.0 binary export. One named node per editable part, positions in metres.
export function glb(form, name = "PlayX model") {
  const doc = {
    asset: { version: "2.0", generator: "PlayX-Anything" },
    scene: 0,
    scenes: [{ name, nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    buffers: [],
    bufferViews: [],
    accessors: [],
  };
  const chunks = [],
    materialIds = new Map();
  let size = 0;
  const shared = new Map();
  function attribute(vertices, i, count, offset) {
    const values = new Float32Array(count * 3);
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let n = 0; n < count; n++)
      for (let k = 0; k < 3; k++) {
        const v = vertices[(i + n) * 13 + offset + k];
        min[k] = Math.min(min[k], v);
        max[k] = Math.max(max[k], v);
        values[n * 3 + k] = v;
      }
    const bufferView =
      doc.bufferViews.push({
        buffer: 0,
        byteLength: values.byteLength,
        byteOffset: size,
        target: 34962,
      }) - 1;
    size += values.byteLength;
    chunks.push(new Uint8Array(values.buffer));
    return (
      doc.accessors.push({
        type: "VEC3",
        componentType: 5126,
        bufferView,
        count,
        min,
        max,
      }) - 1
    );
  }
  for (const group of form.groups) {
    const { start, count, mat } = group;
    if (!materialIds.has(mat)) {
      const [r, g, b, rough, metal, glow] = form.vertices.slice(
        start * 13 + 6,
        start * 13 + 12,
      );
      const col = [r, g, b].map((x) =>
        x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
      );
      const id =
        doc.materials.push({
          name: mat,
          pbrMetallicRoughness: {
            baseColorFactor: [...col, 1],
            roughnessFactor: rough,
            metallicFactor: metal,
          },
          emissiveFactor: col.map((x) => Math.min(1, x * glow)),
        }) - 1;
      materialIds.set(mat, id);
    }
    const vertices = group.local || form.vertices;
    let mesh = shared.get(group.local);
    if (mesh === undefined) {
      mesh =
        doc.meshes.push({
          name: group.name,
          primitives: [
            {
              attributes: {
                POSITION: attribute(
                  vertices,
                  group.local ? 0 : start,
                  count,
                  0,
                ),
                NORMAL: attribute(vertices, group.local ? 0 : start, count, 3),
              },
              material: materialIds.get(mat),
            },
          ],
        }) - 1;
      if (group.local) shared.set(group.local, mesh);
    }
    doc.scenes[0].nodes.push(
      doc.nodes.push({ name: group.name, mesh, matrix: group.matrix }) - 1,
    );
  }
  for (const [key, translation] of Object.entries(form.sockets))
    doc.scenes[0].nodes.push(
      doc.nodes.push({ name: "socket:" + key, translation }) - 1,
    );
  doc.buffers = [{ byteLength: size }];
  const json = new TextEncoder().encode(JSON.stringify(doc));
  const padded = Math.ceil(json.length / 4) * 4;
  const result = new Uint8Array(28 + padded + size),
    view = new DataView(result.buffer);
  const word = (i, n) => view.setUint32(i, n, true);
  word(0, 0x46546c67);
  word(4, 2);
  word(8, result.length);
  word(12, padded);
  word(16, 0x4e4f534a);
  result.fill(32, 20, 20 + padded);
  result.set(json, 20);
  word(20 + padded, size);
  word(24 + padded, 0x004e4942);
  let off = 28 + padded;
  for (const chunk of chunks) {
    result.set(chunk, off);
    off += chunk.length;
  }
  return result;
}
