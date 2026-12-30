// Final film look: lens blur at the edges, colour grade, vignette and grain.
export const FilmShader = {
  name: 'FilmShader',
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    /** 0 = clean play view, 1 = full cinematic lens. */
    lens: { value: 0.35 },
    /** Red danger tint and lens split, driven by the alarm and by hits. */
    danger: { value: 0 },
    aspect: { value: 1.6 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, lens, danger, aspect; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      // Focus falls off above and below the action, like a miniature film set.
      float away = smoothstep(0.2, 0.62, abs(c.y + 0.02)) * lens * 0.011;
      float split = dot(c, c) * (0.0035 + danger * 0.014);
      vec3 col = vec3(0.0); float sum = 0.0;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 2.399963; float r = sqrt(float(i) / 12.0);
        vec2 o = vec2(cos(a), sin(a) * aspect) * r * away;
        col += vec3(texture2D(tDiffuse, vUv + o + c * split).r, texture2D(tDiffuse, vUv + o).g, texture2D(tDiffuse, vUv + o - c * split).b);
        sum += 1.0;
      }
      col /= sum;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      // Teal shadows, warm highlights, a gentle contrast curve.
      col = mix(col, col * vec3(0.86, 1.0, 1.13), (1.0 - smoothstep(0.0, 0.5, l)) * 0.6);
      col = mix(col, col * vec3(1.09, 1.01, 0.9), smoothstep(0.4, 1.0, l) * 0.6);
      col = mix(vec3(l), col, 1.16);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.42);
      float v = smoothstep(0.95, 0.3, length(c * vec2(1.0, 0.85)) * 1.25);
      col *= mix(0.5, 1.0, v);
      col = mix(col, col * vec3(1.25, 0.72, 0.72), danger * (1.0 - v * 0.7));
      col += (hash(vUv * 900.0 + time) - 0.5) * 0.028;
      gl_FragColor = vec4(col, 1.0);
    }`,
};
