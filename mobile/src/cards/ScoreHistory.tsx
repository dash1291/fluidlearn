import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { colors } from '@/theme/tokens';

import type { PracticeSummaryData } from './practiceSummary';

const MAX_PAST_POINTS = 6;

type Point = { score: number; size: number };

export function historyPoints(summary: PracticeSummaryData) {
  const past = summary.pastScores.slice(-MAX_PAST_POINTS);
  const points: Point[] = [...past, { score: summary.score, size: summary.size }];
  return points.map((p, i) => ({
    score: p.score,
    x: 46 + (i * 240) / (points.length - 1),
    y: 100 - (80 * p.score) / p.size,
    label: i === points.length - 1 ? 'This' : String(i + 1),
  }));
}

export function ScoreHistory({ summary }: { summary: PracticeSummaryData }) {
  if (summary.pastScores.length === 0) return null;
  const points = historyPoints(summary);
  const last = points.length - 1;
  const half = summary.size / 2;

  return (
    <Svg
      testID="score-history"
      width="100%"
      viewBox="0 0 320 120"
      style={{ aspectRatio: 320 / 120 }}
      accessibilityRole="image"
      accessibilityLabel={`Scores of the last ${points.length} practice sessions`}>
      <G stroke={colors.border} strokeWidth={1}>
        <Line x1={30} y1={100} x2={310} y2={100} />
        <Line x1={30} y1={60} x2={310} y2={60} />
        <Line x1={30} y1={20} x2={310} y2={20} />
      </G>
      <G fontSize={10} fill={colors.textMuted} textAnchor="end">
        <SvgText x={24} y={103}>0</SvgText>
        <SvgText x={24} y={63}>{Number.isInteger(half) ? String(half) : half.toFixed(1)}</SvgText>
        <SvgText x={24} y={23}>{String(summary.size)}</SvgText>
      </G>
      <Polyline
        fill="none"
        stroke={colors.text}
        strokeWidth={2}
        strokeLinejoin="round"
        points={points.map((p) => `${p.x},${p.y}`).join(' ')}
      />
      {points.map((p, i) =>
        i === last ? (
          <Circle key={i} testID="history-point" cx={p.x} cy={p.y} r={5} fill={colors.text} />
        ) : (
          <Circle key={i} testID="history-point" cx={p.x} cy={p.y} r={3.5} fill={colors.card} stroke={colors.text} strokeWidth={2} />
        ),
      )}
      <G fontSize={10} fill={colors.text} textAnchor="middle">
        {points.map((p, i) => (
          <SvgText key={i} x={p.x} y={p.y - 8} fontWeight={i === last ? '700' : '400'}>{String(p.score)}</SvgText>
        ))}
      </G>
      <G fontSize={10} fill={colors.textMuted} textAnchor="middle">
        {points.map((p, i) => (
          <SvgText key={i} x={p.x} y={115}>{p.label}</SvgText>
        ))}
      </G>
    </Svg>
  );
}
