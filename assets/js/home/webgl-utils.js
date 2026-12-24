const FULLSCREEN_QUAD_VS = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const NORMALIZED_QUAD_VS = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

let sharedRenderer;

function getSharedRenderer(width, height) {
  if (sharedRenderer !== undefined) return sharedRenderer;

  // A detached HTML canvas works on browsers without WebGL on OffscreenCanvas.
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true
  });
  if (!gl) {
    sharedRenderer = null;
    return null;
  }

  const renderer = { canvas, gl, buffer: null, generation: 0 };
  canvas.addEventListener("webglcontextlost", event => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    renderer.buffer = null;
    renderer.generation++;
  });
  sharedRenderer = renderer;
  return renderer;
}

export function onPlanetContextRestored(repaint) {
  sharedRenderer?.canvas.addEventListener("webglcontextrestored", repaint);
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  const program = vs && fs ? gl.createProgram() : null;
  if (program) {
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.detachShader(program, vs);
    gl.detachShader(program, fs);
  }
  if (vs) gl.deleteShader(vs);
  if (fs) gl.deleteShader(fs);
  if (!program) return null;
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

export function createFullscreenQuadProgram(width, fsSrc, bindUniforms, { height = width, normalizedUv = false } = {}) {
  const renderer = getSharedRenderer(width, height);
  if (!renderer) return null;
  const { canvas: scratch, gl } = renderer;
  const vsSrc = normalizedUv ? NORMALIZED_QUAD_VS : FULLSCREEN_QUAD_VS;

  // Keep each result in a 2D canvas for multiple consumers and during context loss.
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const art = canvas.getContext("2d");
  if (!art) return null;
  art.globalCompositeOperation = "copy";

  let generation = -1;
  let program, position, setUniforms;
  let hasFrame = false;

  function prepare() {
    if (generation === renderer.generation) return program;
    generation = renderer.generation;
    program = createProgram(gl, vsSrc, fsSrc);
    if (program) {
      position = gl.getAttribLocation(program, "aPos");
      setUniforms = bindUniforms(gl, program);
    }
    return program;
  }

  if (!gl.isContextLost() && !prepare() && !gl.isContextLost()) return null;

  return {
    canvas,
    get hasFrame() { return hasFrame; },
    render(...args) {
      if (gl.isContextLost() || !prepare()) return false;
      // Only grow the drawing buffer. Use its top-left corner for smaller shaders.
      if (scratch.width < width) scratch.width = width;
      if (scratch.height < height) scratch.height = height;

      if (!renderer.buffer) {
        renderer.buffer = gl.createBuffer();
        if (!renderer.buffer) return false;
        gl.bindBuffer(gl.ARRAY_BUFFER, renderer.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      }

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, renderer.buffer);
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(0, scratch.height - height, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      setUniforms(...args);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(position);

      if (gl.isContextLost()) return false;
      art.drawImage(scratch, 0, 0, width, height, 0, 0, width, height);
      hasFrame = true;
      return true;
    }
  };
}
