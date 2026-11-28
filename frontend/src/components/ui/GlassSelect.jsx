import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export default function GlassSelect({
  id,
  value,
  onValueChange,
  options,
  "aria-label": ariaLabel,
  disabled = false,
  className = "",
}) {
  const generatedId = useId();
  const triggerId = id || `${generatedId}-trigger`;
  const listId = `${generatedId}-listbox`;
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const selected = options[selectedIndex] || options[0];

  function positionList() {
    const trigger = triggerRef.current;
    const list = listRef.current;
    if (!trigger || !list) return;
    const rect = trigger.getBoundingClientRect();
    const gutter = 8;
    const width = Math.min(
      Math.max(rect.width, 190),
      window.innerWidth - gutter * 2,
    );
    const spaceBelow = window.innerHeight - rect.bottom - gutter;
    const spaceAbove = rect.top - gutter;
    const placeAbove = spaceBelow < 170 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      92,
      Math.min(280, placeAbove ? spaceAbove - gutter : spaceBelow - gutter),
    );
    const left = Math.min(
      Math.max(gutter, rect.left),
      window.innerWidth - width - gutter,
    );

    list.style.setProperty("--select-left", `${left}px`);
    list.style.setProperty("--select-width", `${width}px`);
    list.style.setProperty("--select-max-height", `${maxHeight}px`);
    if (placeAbove) {
      list.style.setProperty("--select-top", "auto");
      list.style.setProperty(
        "--select-bottom",
        `${window.innerHeight - rect.top + 6}px`,
      );
    } else {
      list.style.setProperty("--select-top", `${rect.bottom + 6}px`);
      list.style.setProperty("--select-bottom", "auto");
    }
  }

  function close({ restoreFocus = true } = {}) {
    const list = listRef.current;
    if (list?.matches(":popover-open")) list.hidePopover();
    setOpen(false);
    if (restoreFocus)
      requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function show(initialIndex = selectedIndex) {
    if (disabled) return;
    const list = listRef.current;
    setActiveIndex(initialIndex);
    if (!list?.matches(":popover-open")) list?.showPopover();
    setOpen(true);
    requestAnimationFrame(() => {
      positionList();
      listRef.current?.focus({ preventScroll: true });
      listRef.current
        ?.querySelector(`[data-option-index="${initialIndex}"]`)
        ?.scrollIntoView({ block: "nearest" });
    });
  }

  function choose(index) {
    const option = options[index];
    if (!option || option.disabled) return;
    onValueChange(option.value);
    close();
  }

  function moveActive(direction) {
    let next = activeIndex;
    for (let count = 0; count < options.length; count += 1) {
      next = (next + direction + options.length) % options.length;
      if (!options[next].disabled) break;
    }
    setActiveIndex(next);
    requestAnimationFrame(() => {
      listRef.current
        ?.querySelector(`[data-option-index="${next}"]`)
        ?.scrollIntoView({ block: "nearest" });
    });
  }

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (
        !triggerRef.current?.contains(event.target) &&
        !listRef.current?.contains(event.target)
      )
        close({ restoreFocus: false });
    };
    const onViewportChange = () => positionList();
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open]);

  return (
    <div className={`glass-select ${className}`.trim()}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className="glass-select-trigger"
        role="combobox"
        aria-label={ariaLabel}
        aria-controls={listId}
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={(event) => {
          if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
            event.preventDefault();
            const index =
              event.key === "ArrowUp"
                ? (selectedIndex - 1 + options.length) % options.length
                : selectedIndex;
            show(index);
          }
        }}
      >
        <span>{selected?.label}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <div
        ref={listRef}
        id={listId}
        className="glass-select-menu"
        role="listbox"
        aria-label={ariaLabel}
        aria-activedescendant={`${listId}-option-${activeIndex}`}
        tabIndex={-1}
        popover="manual"
        onToggle={(event) => {
          if (event.newState === "closed") setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            moveActive(1);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            moveActive(-1);
          } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
          } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(options.length - 1);
          } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            choose(activeIndex);
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            close();
          } else if (event.key === "Tab") {
            close({ restoreFocus: false });
          } else if (event.key.length === 1) {
            const query = event.key.toLocaleLowerCase();
            const match = options.findIndex(
              (option, index) =>
                index !== activeIndex &&
                !option.disabled &&
                option.label.toLocaleLowerCase().startsWith(query),
            );
            if (match >= 0) setActiveIndex(match);
          }
        }}
      >
        {options.map((option, index) => (
          <button
            type="button"
            role="option"
            id={`${listId}-option-${index}`}
            key={option.value}
            data-option-index={index}
            className="glass-select-option"
            aria-selected={option.value === value}
            data-active={index === activeIndex}
            disabled={option.disabled}
            onPointerMove={() => setActiveIndex(index)}
            onClick={() => choose(index)}
          >
            <span>{option.label}</span>
            <Check size={14} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
