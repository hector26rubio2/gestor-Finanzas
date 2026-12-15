export function conAlfa(color: string, alfa: number): string {
  const limpio = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(limpio)) {
    const n = parseInt(limpio.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
  }
  if (/^#[0-9a-f]{3}$/i.test(limpio)) return conAlfa('#' + [...limpio.slice(1)].map((c) => c + c).join(''), alfa);
  if (limpio.startsWith('rgb'))
    return limpio.replace(/^rgba?\(([^)]+)\)$/, (_, dentro: string) => {
      const partes = dentro.split(/[,/]/).map((x) => x.trim());
      return `rgba(${partes[0]}, ${partes[1]}, ${partes[2]}, ${alfa})`;
    });
  return `color-mix(in srgb, ${limpio} ${Math.round(alfa * 100)}%, transparent)`;
}
