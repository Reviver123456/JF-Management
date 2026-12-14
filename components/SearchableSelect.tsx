"use client";

import { ChevronDown } from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from "react";
import { createPortal } from "react-dom";

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "",
  disabled = false,
  emptyMessage = "—",
  className = "",
  id,
  "aria-label": ariaLabel
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  disabled?: boolean;
  emptyMessage?: string;
  className?: string;
  id?: string;
  "aria-label"?: string;
}) {
  const generatedId = useId();
  const listboxId = `${generatedId}-listbox`;
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isClient = useIsClient();
  const [open, setOpen] = useState(false);
  const [draftQuery, setDraftQuery] = useState(value);
  const [menuStyle, setMenuStyle] = useState<{ top: number; left: number; width: number } | null>(null);
  const inputValue = open ? draftQuery : value;

  const filteredOptions = useMemo(() => {
    const normalizedQuery = (open ? draftQuery : value).trim().toLowerCase();

    if (!normalizedQuery) {
      return options;
    }

    return options.filter((option) => option.toLowerCase().includes(normalizedQuery));
  }, [draftQuery, open, options, value]);

  const updateMenuPosition = () => {
    const input = inputRef.current;

    if (!input) {
      return;
    }

    const rect = input.getBoundingClientRect();
    const menuMaxHeight = 280;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < menuMaxHeight + gap && rect.top > menuMaxHeight + gap;
    const top = openUpward
      ? Math.max(8, rect.top - menuMaxHeight - gap)
      : rect.bottom + gap;

    setMenuStyle({
      top,
      left: rect.left,
      width: rect.width
    });
  };

  useLayoutEffect(() => {
    if (!open) {
      return;
    }

    updateMenuPosition();

    const handlePosition = () => updateMenuPosition();

    window.addEventListener("scroll", handlePosition, true);
    window.addEventListener("resize", handlePosition);

    return () => {
      window.removeEventListener("scroll", handlePosition, true);
      window.removeEventListener("resize", handlePosition);
    };
  }, [open, filteredOptions.length]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;

      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }

      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const commitValue = (nextValue: string) => {
    onChange(nextValue);
    setDraftQuery(nextValue);
    setOpen(false);
  };

  const syncQueryToValue = () => {
    const trimmed = draftQuery.trim();

    if (!trimmed) {
      commitValue("");
      return;
    }

    const matched = options.find((option) => option === trimmed)
      ?? options.find((option) => option.toLowerCase() === trimmed.toLowerCase());

    commitValue(matched ?? trimmed);
  };

  const menu = open && menuStyle && isClient
    ? createPortal(
        <div
          className="searchableSelectMenu"
          id={listboxId}
          ref={menuRef}
          role="listbox"
          style={{
            top: menuStyle.top,
            left: menuStyle.left,
            width: menuStyle.width
          }}
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <button
                key={option}
                aria-selected={option === value}
                className={`searchableSelectOption${option === value ? " isSelected" : ""}`}
                role="option"
                type="button"
                onClick={() => commitValue(option)}
              >
                {option}
              </button>
            ))
          ) : (
            <p className="searchableSelectEmpty">{emptyMessage}</p>
          )}
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <div
        className={`searchableSelect${open ? " isOpen" : ""}${disabled ? " isDisabled" : ""}`}
        ref={rootRef}
      >
        <input
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={open}
          aria-label={ariaLabel}
          className={["field", "searchableSelectInput", className].filter(Boolean).join(" ")}
          disabled={disabled}
          id={id ?? generatedId}
          placeholder={placeholder}
          ref={inputRef}
          role="combobox"
          type="text"
          value={inputValue}
          onChange={(event) => {
            setDraftQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setDraftQuery(value);
            setOpen(true);
          }}
          onBlur={() => {
            window.setTimeout(() => {
              if (!menuRef.current?.contains(document.activeElement)) {
                syncQueryToValue();
              }
            }, 120);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && filteredOptions[0]) {
              event.preventDefault();
              commitValue(filteredOptions[0]);
            }
          }}
        />
        <button
          aria-label={ariaLabel}
          className="searchableSelectToggle"
          disabled={disabled}
          type="button"
          onClick={() => {
            if (disabled) {
              return;
            }

            setOpen((current) => !current);
            inputRef.current?.focus();
          }}
        >
          <ChevronDown size={16} strokeWidth={2.2} />
        </button>
      </div>
      {menu}
    </>
  );
}