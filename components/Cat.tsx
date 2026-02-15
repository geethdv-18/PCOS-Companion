import React from 'react';
import Svg, { Circle, Ellipse, Path, G, Line, Text as SvgText } from 'react-native-svg';
import { colors } from '@/constants/tokens';

interface CatProps {
  state: 'sleeping' | 'sleepy' | 'curious' | 'playful' | 'purring';
  size?: number;
}

export default function Cat({ state, size = 56 }: CatProps) {
  const scale = size / 100;
  const showBlush = state === 'playful' || state === 'purring';
  const showPaws = state === 'purring';
  const showSparkles = state === 'purring';

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <G transform={`translate(50, 50)`}>
        {state === 'sleeping' ? (
          <G>
            <Ellipse cx={0} cy={10} rx={30} ry={18} fill={colors.catFur} />
            <Ellipse cx={0} cy={8} rx={22} ry={15} fill={colors.catFur} />
            <Circle cx={-12} cy={-2} r={10} fill={colors.catFur} />
            <Circle cx={12} cy={-2} r={10} fill={colors.catFur} />
            <Ellipse cx={0} cy={0} rx={18} ry={14} fill={colors.catFur} />
            <Circle cx={-10} cy={-10} r={7} fill={colors.catFur} />
            <Circle cx={10} cy={-10} r={7} fill={colors.catFur} />
            <Circle cx={-10} cy={-12} r={4} fill="#F3E4E7" />
            <Circle cx={10} cy={-12} r={4} fill="#F3E4E7" />
            <Line x1={-6} y1={-2} x2={-2} y2={-2} stroke={colors.catEye} strokeWidth={1.5} strokeLinecap="round" />
            <Line x1={2} y1={-2} x2={6} y2={-2} stroke={colors.catEye} strokeWidth={1.5} strokeLinecap="round" />
            <Circle cx={0} cy={1} r={1.5} fill={colors.catNose} />
            <Path d={`M -24 14 Q -28 8 -22 12`} stroke={colors.catDark} strokeWidth={6} strokeLinecap="round" fill="none" />
            <SvgText x={18} y={-12} fontSize={8} fill={colors.textLight} fontWeight="300">z</SvgText>
            <SvgText x={24} y={-20} fontSize={6} fill={colors.textLight} fontWeight="300">z</SvgText>
          </G>
        ) : (
          <G>
            <Ellipse cx={0} cy={16} rx={20} ry={22} fill={colors.catFur} />
            <Ellipse cx={0} cy={-6} rx={18} ry={16} fill={colors.catFur} />
            <Circle cx={-12} cy={-18} r={8} fill={colors.catFur} />
            <Circle cx={12} cy={-18} r={8} fill={colors.catFur} />
            <Circle cx={-12} cy={-20} r={4.5} fill="#F3E4E7" />
            <Circle cx={12} cy={-20} r={4.5} fill="#F3E4E7" />

            <Ellipse cx={-2} cy={-10} rx={8} ry={4} fill={colors.catDark} opacity={0.15} />
            <Ellipse cx={4} cy={-10} rx={6} ry={3} fill={colors.catDark} opacity={0.1} />

            {(state === 'sleepy') && (
              <G>
                <Line x1={-8} y1={-5} x2={-2} y2={-5} stroke={colors.catEye} strokeWidth={1.5} strokeLinecap="round" />
                <Line x1={2} y1={-5} x2={8} y2={-5} stroke={colors.catEye} strokeWidth={1.5} strokeLinecap="round" />
              </G>
            )}

            {(state === 'curious') && (
              <G>
                <Circle cx={-6} cy={-6} r={4.5} fill="white" />
                <Circle cx={6} cy={-6} r={4.5} fill="white" />
                <Circle cx={-5} cy={-6} r={2.5} fill={colors.catEye} />
                <Circle cx={7} cy={-6} r={2.5} fill={colors.catEye} />
                <Circle cx={-4} cy={-7} r={1} fill="white" />
                <Circle cx={8} cy={-7} r={1} fill="white" />
                <Circle cx={-14} cy={-2} r={0.8} fill={colors.catDark} />
                <Circle cx={14} cy={-2} r={0.8} fill={colors.catDark} />
                <Circle cx={-16} cy={-4} r={0.8} fill={colors.catDark} />
                <Circle cx={16} cy={-4} r={0.8} fill={colors.catDark} />
              </G>
            )}

            {(state === 'playful' || state === 'purring') && (
              <G>
                <Path d="M -9 -6 Q -5 -9 -1 -6" stroke={colors.catEye} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Path d="M 1 -6 Q 5 -9 9 -6" stroke={colors.catEye} strokeWidth={1.8} strokeLinecap="round" fill="none" />
              </G>
            )}

            <Circle cx={0} cy={-1} r={2} fill={colors.catNose} />

            {state === 'purring' && (
              <Path d="M -4 1 Q 0 4 4 1" stroke={colors.catEye} strokeWidth={1} strokeLinecap="round" fill="none" />
            )}

            {showBlush && (
              <G>
                <Circle cx={-12} cy={-1} r={4} fill={colors.catCheek} opacity={0.5} />
                <Circle cx={12} cy={-1} r={4} fill={colors.catCheek} opacity={0.5} />
              </G>
            )}

            {state === 'playful' && (
              <Ellipse cx={-14} cy={20} rx={5} ry={3} fill={colors.catFur} />
            )}

            {showPaws && (
              <G>
                <Ellipse cx={-12} cy={34} rx={5} ry={3.5} fill={colors.catFur} />
                <Ellipse cx={12} cy={34} rx={5} ry={3.5} fill={colors.catFur} />
                <Circle cx={-12} cy={34} r={1.5} fill={colors.catNose} opacity={0.5} />
                <Circle cx={12} cy={34} r={1.5} fill={colors.catNose} opacity={0.5} />
              </G>
            )}

            {state === 'sleepy' && (
              <Path d={`M 22 10 Q 26 0 24 14`} stroke={colors.catDark} strokeWidth={5} strokeLinecap="round" fill="none" />
            )}
            {state === 'curious' && (
              <Path d={`M 22 8 Q 28 -4 26 12`} stroke={colors.catDark} strokeWidth={5.5} strokeLinecap="round" fill="none" />
            )}
            {state === 'playful' && (
              <Path d={`M 22 6 Q 32 -8 28 10`} stroke={colors.catDark} strokeWidth={6} strokeLinecap="round" fill="none" />
            )}
            {state === 'purring' && (
              <Path d={`M 22 4 Q 34 -10 26 0 Q 30 8 28 14`} stroke={colors.catDark} strokeWidth={6} strokeLinecap="round" fill="none" />
            )}

            {showSparkles && (
              <G>
                <Circle cx={-28} cy={-20} r={2} fill={colors.rose} opacity={0.6} />
                <Circle cx={30} cy={-16} r={1.5} fill={colors.rose} opacity={0.5} />
                <Circle cx={-22} cy={-28} r={1.2} fill={colors.rose} opacity={0.4} />
                <Circle cx={26} cy={-26} r={1.8} fill={colors.rose} opacity={0.5} />
              </G>
            )}
          </G>
        )}
      </G>
    </Svg>
  );
}
