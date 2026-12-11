"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "../Icon";

type Option = { value: string; label: string };
export function StudioSelect({
  label,
  value,
  options,
  onChange,
  searchable = false,
  disabled = false,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  searchable?: boolean;
  disabled?: boolean;
}) {
  const id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false),
    [filter, setFilter] = useState("");
  const shown = options.filter((o) =>
    o.label.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const selected = options.find((o) => o.value === value);
  useEffect(() => {
    if (!open) return;
    function dismiss() {
      box.current?.hidePopover();
    }
    function onScroll(event: Event) {
      if (event.target instanceof Node && box.current?.contains(event.target)) return;
      dismiss();
    }
    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("scroll", onScroll);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);
  function prepareMenu() {
    const menu = box.current,
      button = trigger.current;
    if (!menu || !button) return;
    setFilter("");
    const rect = button.getBoundingClientRect(),
      below = window.innerHeight - rect.bottom - 12;
    const above = below < 160 && rect.top > below;
    const width = Math.min(innerWidth - 24, Math.max(rect.width, 224));
    Object.assign(menu.style, {
      left: Math.max(12, Math.min(rect.left, innerWidth - width - 12)) + "px",
      width: width + "px",
      top: above ? "auto" : rect.bottom + 5 + "px",
      bottom: above ? innerHeight - rect.top + 5 + "px" : "auto",
      maxHeight:
        Math.max(80, Math.min(305, above ? rect.top - 12 : below)) + "px",
    });
    requestAnimationFrame(() =>
      (
        menu.querySelector<HTMLElement>(
          searchable ? "input" : '[aria-selected="true"]',
        ) || menu.querySelector<HTMLElement>('[role="option"]')
      )?.focus({ preventScroll: true }),
    );
  }
  return (
    <div className="studio-select">
      <span id={id + "-label"}>{label}</span>
      <button
        type="button"
        ref={trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id + "-list"}
        aria-labelledby={id + "-label " + id + "-value"}
        disabled={disabled}
        popoverTarget={id + "-popover"}
        popoverTargetAction="toggle"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!box.current?.matches(":popover-open")) trigger.current?.click();
          }
        }}
      >
        <span id={id + "-value"}>{selected?.label || "Choose an option"}</span>
        <Icon name="chevron-down" size={15} />
      </button>
      <div
        popover="auto"
        id={id + "-popover"}
        onBeforeToggle={event => { if (event.newState === "open") prepareMenu(); }}
        ref={box}
        className="studio-options"
        onToggle={(e) => setOpen(e.newState === "open")}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            e.preventDefault();
            box.current?.hidePopover();
            trigger.current?.focus();
            return;
          }
          if (e.key === "Tab") {
            box.current?.hidePopover();
            return;
          }
          const items = Array.from(
            box.current?.querySelectorAll<HTMLButtonElement>(
              '[role="option"]',
            ) ?? [],
          );
          if (!items.length) return;
          const index = items.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          if (
            ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) &&
            !(
              e.target instanceof HTMLInputElement &&
              ["Home", "End"].includes(e.key)
            )
          ) {
            e.preventDefault();
            items[
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? items.length - 1
                  : e.key === "ArrowUp"
                    ? index <= 0
                      ? items.length - 1
                      : index - 1
                    : (index + 1) % items.length
            ].focus();
          } else if (!searchable && e.key.length === 1 && /\S/.test(e.key))
            items
              .find((i) =>
                i.textContent?.toLowerCase().startsWith(e.key.toLowerCase()),
              )
              ?.focus();
        }}
      >
        {searchable && (
          <input
            type="search"
            aria-label={"Search " + label.toLowerCase()}
            placeholder="Type to filter…"
            onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();box.current?.querySelector<HTMLButtonElement>('[role="option"]')?.click()}}}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
        <div id={id + "-list"} role="listbox" aria-labelledby={id + "-label"}>
          {shown.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={value === o.value}
              onClick={() => {
                box.current?.hidePopover();
                trigger.current?.focus({ preventScroll: true });
                onChange(o.value);
              }}
            >
              {o.label}
              {o.value === value && <Icon name="check" size={15} />}
            </button>
          ))}
        </div>
        {!shown.length && <p role="status">No matches. Try another search.</p>}
      </div>
    </div>
  );
}
