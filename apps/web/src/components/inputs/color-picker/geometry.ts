// busca el punto en donde esta situado
export const point = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180; // convertimos los grados a radianes

  // [
  // centro en x + el radio + coseno del angulo sacado  ==> se saca el punto en el eje x , respecto a su centro , radio y la inclinación que tien
  // ,
  // centro en y + el radio + seno del angulo sacado  ==> se saca el punto en el eje y , respecto a su centro , radio y la inclinación que tien
  // ]
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
};

// Una celda de cuña entre dos radios y dos ángulos
export const wedge = (
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
) => {
  const [x0, y0] = point(cx, cy, r0, a0),
    [x1, y1] = point(cx, cy, r1, a0);
  const [x2, y2] = point(cx, cy, r1, a1),
    [x3, y3] = point(cx, cy, r0, a1);
  return `M${x0} ${y0} L${x1} ${y1} A${r1} ${r1} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${r0} ${r0} 0 0 0 ${x0} ${y0} Z`;
};
