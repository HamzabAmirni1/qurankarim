import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';

/**
 * Android WebView + Arabic Gboard/MIUI IME-safe text input.
 * - Exposes underlying DOM element via forwarded ref so callers always read live value.
 * - Never blocks onInput during IME composition so search results update DIRECTLY.
 * - Commits on compositionend and blur so final Arabic words are never truncated.
 */
export const ImeInput = forwardRef(function ImeInput(
  {
    value = '',
    onChange,
    debounceMs = 0,
    onBlur,
    ...rest
  },
  forwardedRef
) {
  const inputRef = useRef(null);
  const composingRef = useRef(false);
  const timerRef = useRef(null);

  useImperativeHandle(forwardedRef, () => inputRef.current);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const isFocused = document.activeElement === el;
    if (!isFocused && !composingRef.current && el.value !== value) {
      el.value = value;
    }
  }, [value]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const emitValue = (nextVal, immediate = false) => {
    if (!onChange) return;
    if (debounceMs > 0 && !immediate) {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        onChange(nextVal);
      }, debounceMs);
    } else {
      clearTimeout(timerRef.current);
      onChange(nextVal);
    }
  };

  return (
    <input
      ref={inputRef}
      defaultValue={value}
      dir="auto"
      lang="ar"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={(e) => {
        composingRef.current = false;
        emitValue(e.currentTarget.value, true);
      }}
      onInput={(e) => {
        emitValue(e.currentTarget.value, false);
      }}
      onBlur={(e) => {
        composingRef.current = false;
        emitValue(e.currentTarget.value, true);
        if (onBlur) onBlur(e);
      }}
      {...rest}
    />
  );
});

export const ImeTextarea = forwardRef(function ImeTextarea(
  {
    value = '',
    onChange,
    onBlur,
    ...rest
  },
  forwardedRef
) {
  const areaRef = useRef(null);
  const composingRef = useRef(false);

  useImperativeHandle(forwardedRef, () => areaRef.current);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const isFocused = document.activeElement === el;
    if (!isFocused && !composingRef.current && el.value !== value) {
      el.value = value;
    }
  }, [value]);

  return (
    <textarea
      ref={areaRef}
      defaultValue={value}
      dir="auto"
      lang="ar"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={(e) => {
        composingRef.current = false;
        if (onChange) onChange(e.currentTarget.value);
      }}
      onInput={(e) => {
        if (onChange) onChange(e.currentTarget.value);
      }}
      onBlur={(e) => {
        composingRef.current = false;
        if (onChange) onChange(e.currentTarget.value);
        if (onBlur) onBlur(e);
      }}
      {...rest}
    />
  );
});

export default ImeInput;
