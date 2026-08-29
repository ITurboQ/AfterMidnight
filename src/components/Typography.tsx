/**
 * Text primitives.
 *
 * Every piece of text in the app comes through here, so the type scale in the theme is the only
 * place sizes are decided. A raw `<Text>` with an inline `fontSize` anywhere in `src/screens` is
 * a bug, not a shortcut.
 */

import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { palette, type as typeScale } from '../theme';

type Variant = keyof typeof typeScale;
type Tone = 'primary' | 'muted' | 'faint' | 'amber' | 'plum' | 'danger';

const TONE: Record<Tone, string> = {
  primary: palette.text,
  muted: palette.textMuted,
  faint: palette.textFaint,
  amber: palette.amberSoft,
  plum: palette.plumBright,
  danger: palette.danger,
};

export interface TypeProps extends TextProps {
  variant?: Variant;
  tone?: Tone;
  align?: TextStyle['textAlign'];
  /** Renders in small caps style: uppercase with wide tracking. Used for section labels. */
  caps?: boolean;
}

export function Type({
  variant = 'body',
  tone = 'primary',
  align,
  caps = false,
  style,
  children,
  ...rest
}: TypeProps) {
  const scale = typeScale[variant];
  return (
    <Text
      {...rest}
      style={[
        {
          color: TONE[tone],
          fontSize: scale.size,
          lineHeight: scale.leading,
          fontWeight: scale.weight,
          letterSpacing: caps ? scale.spacing + 1.4 : scale.spacing,
          textAlign: align,
        },
        caps && styles.caps,
        style,
      ]}
    >
      {caps && typeof children === 'string' ? children.toUpperCase() : children}
    </Text>
  );
}

/** The game's title treatment. Used on the main menu and the splash-adjacent loader. */
export function TitleMark({ align = 'center' }: { align?: TextStyle['textAlign'] }) {
  return (
    <>
      <Type variant="caption" tone="plum" align={align} caps>
        After Midnight
      </Type>
      <Type variant="display" tone="primary" align={align} style={styles.titleMain}>
        The City{'\n'}Remembers
      </Type>
    </>
  );
}

const styles = StyleSheet.create({
  caps: {
    textTransform: 'uppercase',
  },
  titleMain: {
    marginTop: 6,
  },
});
