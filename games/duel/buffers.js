/** New vertices for a mesh that moves every frame. mesh.updateVerticesData() also throws away the mesh's vertex array
 *  objects, so the GPU driver had to build them again each frame (costly in WebKit); writing the buffer keeps them. */
export function writeVertices(mesh, data) {
  for (const kind in data) mesh.getVertexBuffer(kind).updateDirectly(data[kind], 0);
}
