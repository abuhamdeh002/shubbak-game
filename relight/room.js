// Sitti's window, painted over the city. Each film frame holds the room on top and, below it, how solid it is:
// black where the window stands open. Used by the front page and by Relight Jaffa.
window.roomPainter = function (canvas, film) {
  const g = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!g) throw new Error("WebGL is not available");
  const p = g.createProgram();
  for (const [kind, src] of [[g.VERTEX_SHADER, "attribute vec2 a; uniform vec2 s; uniform float o; varying vec2 v; void main() { v = a * s * .5 + .5; v.y += o; gl_Position = vec4(a, 0., 1.); }"],
    [g.FRAGMENT_SHADER, "precision highp float; varying vec2 v; uniform sampler2D t; void main() { vec2 u = vec2(v.x, clamp(v.y, .002, .998) * .5); float o = smoothstep(.03, .97, texture2D(t, u).g); gl_FragColor = vec4(min(texture2D(t, u + vec2(0., .5)).rgb, o), o); }"]]) {
    const sh = g.createShader(kind); g.shaderSource(sh, src); g.compileShader(sh); g.attachShader(p, sh);
  }
  g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
  g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const a = g.getAttribLocation(p, "a"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
  for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
  const size = g.getUniformLocation(p, "s"), low = g.getUniformLocation(p, "o");
  // covers w x h device pixels; mirror: for right-to-left pages; lower: 0 keeps the middle of the picture, 1 its foot
  return (w, h, mirror, lower) => {
    const wide = w / h / (film.videoWidth / film.videoHeight * 2), tall = Math.min(1, 1 / wide);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; g.viewport(0, 0, w, h); }
    g.uniform2f(size, Math.min(1, wide) * (mirror ? -1 : 1), tall); g.uniform1f(low, (tall - 1) / 2 * (lower || 0));
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, film); g.drawArrays(g.TRIANGLES, 0, 3);
  };
};
