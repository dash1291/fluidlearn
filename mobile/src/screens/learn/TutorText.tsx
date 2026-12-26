import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ScrollView, StyleSheet, Text, type TextStyle, View, type ViewStyle } from 'react-native';
import { type MarkedStyles, Renderer, useMarkdown } from 'react-native-marked';

import { monoFontFamily } from '@/theme/fonts';
import { colors, lineHeights, radii, typeScale, weights } from '@/theme/tokens';

const PARSE_INTERVAL_MS = 100;
const CURSOR_HALF_CYCLE_MS = 400;
const TABLE_COLUMN_WIDTH = 120;

const bodyText = { color: colors.text, fontSize: typeScale.body, lineHeight: typeScale.body * lineHeights.assistant };
// Inline styles carry no size so they inherit it from the text around them (table cells use 13).
const inherit = { fontSize: undefined, lineHeight: undefined, color: undefined };
const smallText = { fontSize: typeScale.small, lineHeight: typeScale.small * lineHeights.body };

const markedStyles: MarkedStyles = {
  text: bodyText,
  paragraph: { paddingVertical: 0 },
  strong: { ...inherit, fontWeight: weights.semibold },
  em: inherit,
  strikethrough: inherit,
  link: { ...inherit, color: colors.text, fontStyle: 'normal', textDecorationLine: 'underline' },
  codespan: {
    ...inherit,
    fontFamily: monoFontFamily,
    fontSize: typeScale.small,
    fontStyle: 'normal',
    fontWeight: weights.regular,
    backgroundColor: colors.completed,
  },
  code: {
    backgroundColor: colors.completed,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radii.control,
    minWidth: '100%',
  },
  codeText: { ...bodyText, fontFamily: monoFontFamily, fontSize: typeScale.small, fontStyle: 'normal' },
  blockquote: { borderLeftWidth: 3, borderLeftColor: colors.border, paddingLeft: 10, opacity: 1 },
  li: { ...bodyText, flexShrink: 1 },
  list: { minWidth: 18 },
  hr: { borderBottomColor: colors.border, marginVertical: 4 },
  ...Object.fromEntries(
    (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((h) => [
      h,
      {
        ...bodyText,
        fontWeight: weights.semibold,
        marginTop: 10,
        marginBottom: 4,
        paddingBottom: 0,
        borderBottomWidth: 0,
      },
    ]),
  ),
};

const markedTheme = { colors: { text: colors.text, link: colors.text, border: colors.border, code: colors.completed } };

// Text nodes the library builds carry their own explicit style, so context a block sets
// (muted colour, table cell size) is applied by cloning the nodes it contains.
function restyle(node: ReactNode, override: TextStyle): ReactNode {
  return Children.map(node, (child) => {
    if (!isValidElement(child)) return child;
    const element = child as ReactElement<{ style?: unknown; children?: ReactNode }>;
    const children = element.props.children;
    const restyled = children === undefined ? undefined : restyle(children, override);
    return cloneElement(
      element,
      element.type === Text ? { style: [element.props.style, override] } : {},
      ...(restyled === undefined ? [] : [restyled]),
    );
  });
}

class TutorRenderer extends Renderer {
  // The library merges a code span's own weight and style over the bold or italic around it.
  strong(children: string | ReactNode[], styles?: TextStyle): ReactNode {
    const inner = typeof children === 'string' ? children : (restyle(children, { fontWeight: weights.semibold }) as ReactNode[]);
    return super.strong(inner, styles);
  }

  em(children: string | ReactNode[], styles?: TextStyle): ReactNode {
    const inner = typeof children === 'string' ? children : (restyle(children, { fontStyle: 'italic' }) as ReactNode[]);
    return super.em(inner, styles);
  }

  blockquote(children: ReactNode[], styles?: ViewStyle): ReactNode {
    return super.blockquote(restyle(children, { color: colors.textMuted }) as ReactNode[], styles);
  }

  listItem(children: ReactNode[], styles?: ViewStyle): ReactNode {
    return (
      <View key={this.getKey()} style={listItemStyle}>
        {super.listItem(children, styles)}
      </View>
    );
  }

  table(header: ReactNode[][], rows: ReactNode[][][]): ReactNode {
    const cell = (content: ReactNode[], key: number, head: boolean) => (
      <View key={key} testID="table-cell" style={[styles.cell, head && styles.headCell]}>
        {restyle(content, head ? { ...smallText, fontWeight: weights.semibold } : smallText)}
      </View>
    );
    return (
      <ScrollView horizontal key={this.getKey()}>
        <View style={styles.table}>
          <View style={styles.row}>{header.map((c, i) => cell(c, i, true))}</View>
          {rows.map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((c, i) => cell(c, i, false))}
            </View>
          ))}
        </View>
      </ScrollView>
    );
  }
}

// The renderer numbers its element keys as it goes, so one renderer per parse keeps a
// block's key the same from one parse to the next and React updates it instead of remounting.
function useThrottledText(text: string, isStreaming: boolean) {
  const [shown, setShown] = useState(text);
  const latest = useRef(text);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    latest.current = text;
    if (!isStreaming || timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      setShown(latest.current);
    }, PARSE_INTERVAL_MS);
  }, [text, isStreaming]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return isStreaming ? shown : text;
}

function StreamingCursor() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const id = setInterval(() => setOn((v) => !v), CURSOR_HALF_CYCLE_MS);
    return () => clearInterval(id);
  }, []);
  return <View testID="streaming-cursor" style={[styles.cursor, { opacity: on ? 1 : 0 }]} />;
}

type Props = { text: string; isStreaming: boolean };

export function TutorText({ text, isStreaming }: Props) {
  const value = useThrottledText(text, isStreaming);
  const renderer = useMemo(() => {
    void value;
    return new TutorRenderer();
  }, [value]);
  const elements = useMarkdown(value, { renderer, styles: markedStyles, theme: markedTheme, colorScheme: 'light' });

  return (
    <View style={styles.root}>
      {elements.map((element, index) => (
        <View key={index}>{element}</View>
      ))}
      {isStreaming ? <StreamingCursor /> : null}
    </View>
  );
}

const listItemStyle: ViewStyle = { marginVertical: 1 };

const styles = StyleSheet.create({
  root: { gap: 8 },
  table: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row' },
  cell: {
    width: TABLE_COLUMN_WIDTH,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  headCell: { backgroundColor: colors.completed },
  cursor: { width: 2, height: 14, backgroundColor: colors.text },
});
