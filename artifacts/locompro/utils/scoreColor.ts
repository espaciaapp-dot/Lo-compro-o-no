/**
 * scoreColor.ts — helper para convertir un puntaje (1–100) al color de tema correspondiente.
 *
 * Umbrales:
 *   ≥ 65 → verde  (Lo compro)
 *   ≥ 40 → amarillo (Lo compro con matiz)
 *   < 40 → rojo   (No lo compro)
 *
 * Acepta cualquier objeto que tenga los tres tokens de veredicto,
 * lo que lo hace compatible con el retorno de useColors() sin importar el hook.
 */

interface ScoreColors {
  verdictGreen: string;
  verdictYellow: string;
  verdictRed: string;
}

export function scoreToColor(score: number, colors: ScoreColors): string {
  if (score >= 65) return colors.verdictGreen;
  if (score >= 40) return colors.verdictYellow;
  return colors.verdictRed;
}
