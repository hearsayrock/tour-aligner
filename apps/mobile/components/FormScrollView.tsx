import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Keyboard, Platform, ScrollView, TextInput, View, type ScrollViewProps, type TextInputProps, type ViewProps } from 'react-native';

type Target = RefObject<ComponentRef<typeof View> | ComponentRef<typeof TextInput> | null>;
const FormFocus = createContext<((target: Target, active: boolean) => void) | null>(null);
const FormHeight = createContext(0);

export function FormScrollView({ onLayout, onContentSizeChange, ...props }: ScrollViewProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const active = useRef<Target | null>(null);
  const [height, setHeight] = useState(0);
  const revision = useRef(0);

  const reveal = useCallback(() => {
    const request = ++revision.current;
    const control = active.current?.current;
    const content = scroll.current?.getInnerViewRef();
    if (!control || !content || !height) return;
    // Measure in content coordinates, so headers, safe areas and the current
    // scroll offset do not affect where the center of the visible form is.
    control.measureLayout(content, (_, top, _width, controlHeight) => {
      if (revision.current !== request || active.current?.current !== control) return;
      const y = top - Math.max(0, (height - controlHeight) / 2);
      scroll.current?.scrollTo({ y: Math.max(0, y), animated: true });
    });
  }, [height]);
  useLayoutEffect(reveal, [reveal]);

  const track = useCallback((target: Target, focused: boolean) => {
    if (focused) {
      active.current = target;
      reveal();
    } else if (active.current === target) {
      active.current = null;
    }
  }, [reveal]);

  return <FormFocus.Provider value={track}><FormHeight.Provider value={height}>
    <ScrollView ref={scroll} keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'} keyboardShouldPersistTaps="handled" {...props}
      onLayout={event => {
        setHeight(event.nativeEvent.layout.height);
        onLayout?.(event);
      }}
      onContentSizeChange={(width, height) => {
        reveal();
        onContentSizeChange?.(width, height);
      }} />
  </FormHeight.Provider></FormFocus.Provider>;
}

export function FormTextInput({ onFocus, onBlur, style, ...props }: TextInputProps) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const track = useContext(FormFocus);
  const height = useContext(FormHeight);
  return <TextInput {...props} ref={input}
    style={[style, props.multiline && { maxHeight: height ? height / 2 : '40%' }]}
    onFocus={event => { track?.(input, true); onFocus?.(event); }}
    onBlur={event => { track?.(input, false); onBlur?.(event); }} />;
}

// Reveal an inline picker or list of choices once when it opens. Selecting
// an item or scrolling through a long list should not move it back to the top.
export function FormChoices({ onLayout, dismissKeyboard = true, ...props }: ViewProps & { dismissKeyboard?: boolean }) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const opened = useRef(false);
  const track = useContext(FormFocus);
  return <View {...props} collapsable={false} ref={view} onLayout={event => {
    if (!opened.current) {
      opened.current = true;
      if (dismissKeyboard) Keyboard.dismiss();
      // A slow search can finish after the user has started typing again.
      if (dismissKeyboard || !TextInput.State.currentlyFocusedInput?.()) track?.(view, true);
    }
    onLayout?.(event);
  }} />;
}
