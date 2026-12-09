"use client";

import { usePathname } from "next/navigation";
import { useId, useLayoutEffect, useRef, type ComponentPropsWithoutRef } from "react";

interface Origin {
  element: Element;
  bounds: DOMRect;
  radius: string;
}

export function spatialOrigin(element: Element): Origin {
  return {
    element,
    bounds: element.getBoundingClientRect(),
    radius: getComputedStyle(element).borderTopLeftRadius,
  };
}

export function animateSpatial(panel: HTMLElement, origin?: Origin, reverse = false) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const styles = getComputedStyle(panel);
  const time = styles.getPropertyValue("--spatial-duration").trim();
  const duration = (Number.parseFloat(time) || 0) * (time.endsWith("ms") ? 1 : 1000) || 320;
  const easing = styles.getPropertyValue("--spatial-ease").trim() || "ease-out";
  const bounds = panel.getBoundingClientRect();
  const start = origin?.element.isConnected ? origin.element.getBoundingClientRect() : origin?.bounds;
  const radius = styles.borderTopLeftRadius;
  // Reveal the panel at its final text size. Scaling the panel stretched every glyph,
  // especially when a wide, short trigger opened a tall dialog.
  const insetX = start ? Math.max(0, (bounds.width - start.width) / 2) : 0;
  const insetY = start ? Math.max(0, (bounds.height - start.height) / 2) : 0;
  const dx = start ? start.left + start.width / 2 - bounds.left - bounds.width / 2 : 0;
  const dy = start ? start.top + start.height / 2 - bounds.top - bounds.height / 2 : 4;
  const from = {
    transform: `translate(${dx}px, ${dy}px)`,
    clipPath: `inset(${insetY}px ${insetX}px round ${origin?.radius || radius})`,
    opacity: 0.3,
  };
  const to = { transform: "translate(0px, 0px)", clipPath: `inset(0px 0px round ${radius})`, opacity: 1 };
  return panel.animate(reverse ? [to, from] : [from, to], { duration, easing });
}

const focusable = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type OverlayProps = ComponentPropsWithoutRef<"div"> & { onDismiss: () => void };
let trigger: Origin | undefined;
let triggerTime = 0;
const detailPath = /^\/(?:weddings|leveranciers|blog|dm)\/[^/]+$/;

type DetailNavigation = {
  source: string;
  target: string;
  origin: Origin;
  detail?: Origin;
};

export function SpatialInteractions() {
  const pathname = usePathname();
  const navigation = useRef<DetailNavigation | null>(null);

  useLayoutEffect(() => {
    function remember(event: MouseEvent) {
      const element = event.target instanceof Element && event.target.closest("button, a[href], [role='button'], label");
      if (element && !element.closest(".ddp-spatial-overlay")) {
        trigger = spatialOrigin(element);
        triggerTime = performance.now();
        if (element instanceof HTMLAnchorElement && element.origin === window.location.origin &&
            !element.target && !element.hasAttribute("download") && !event.metaKey && !event.ctrlKey &&
            !event.shiftKey && !event.altKey && element.pathname !== window.location.pathname &&
            detailPath.test(element.pathname)) {
          navigation.current = { source: window.location.pathname, target: element.pathname, origin: trigger };
        }
      }
    }
    let held: Element | null = null;
    function release() {
      held?.removeAttribute("data-ddp-held");
      held = null;
    }
    function keyPress(event: KeyboardEvent) {
      if (event.repeat || (event.key !== " " && event.key !== "Enter")) return;
      if (!(event.target instanceof Element) || !event.target.matches("button, [role='button'], [role='tab'], a[href], input[type='submit'], input[type='button']")) return;
      release();
      held = event.target;
      held.setAttribute("data-ddp-held", "");
    }
    document.addEventListener("click", remember, true);
    document.addEventListener("keydown", keyPress, true);
    document.addEventListener("keyup", release, true);
    document.addEventListener("focusout", release, true);
    window.addEventListener("blur", release);
    return () => {
      release();
      document.removeEventListener("click", remember, true);
      document.removeEventListener("keydown", keyPress, true);
      document.removeEventListener("keyup", release, true);
      document.removeEventListener("focusout", release, true);
      window.removeEventListener("blur", release);
    };
  }, []);

  useLayoutEffect(() => {
    const transition = navigation.current;
    if (!transition) return;
    if (pathname !== transition.source && pathname !== transition.target) {
      navigation.current = null;
      return;
    }

    function animateDetail() {
      if (!transition) return false;
      if (pathname === transition.source && transition.detail) {
        const link = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
          .find(anchor => anchor.pathname === transition.target && anchor.getClientRects().length);
        if (!link) return false;
        animateSpatial(link, transition.detail);
        navigation.current = null;
        return true;
      }
      if (pathname !== transition.target) return true;
      const panel = document.querySelector<HTMLElement>("[data-spatial-detail]");
      if (!panel) return false;
      transition.detail = spatialOrigin(panel);
      animateSpatial(panel, transition.origin);
      return true;
    }

    if (animateDetail()) return;
    // Some client-rendered profiles show a loading state before their heading mounts.
    const observer = new MutationObserver(() => { if (animateDetail()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    const timer = window.setTimeout(() => observer.disconnect(), 2000);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [pathname]);

  return null;
}

export default function SpatialOverlay({ className, children, onDismiss, onKeyDown, ...props }: OverlayProps) {
  const ref = useRef<HTMLDivElement>(null);
  const headingId = useId();

  useLayoutEffect(() => {
    const overlay = ref.current;
    const panel = overlay?.firstElementChild;
    if (!overlay || !(panel instanceof HTMLElement)) return;
    const currentFocus = document.activeElement;
    const nestedFocus = currentFocus instanceof HTMLElement && currentFocus.closest(".ddp-spatial-overlay") !== overlay &&
      currentFocus.closest(".ddp-spatial-overlay") ? currentFocus : null;
    const origin = nestedFocus ? spatialOrigin(nestedFocus) : performance.now() - triggerTime < 1500 ? trigger : undefined;
    const opener = origin?.element instanceof HTMLElement ? origin.element : currentFocus;
    const locationAtOpen = window.location.href;
    const heading = panel.querySelector<HTMLElement>("h1,h2,h3");
    if (heading && !props["aria-label"]) {
      heading.id ||= headingId;
      overlay.setAttribute("aria-labelledby", heading.id);
    }

    panel.classList.add("ddp-spatial-panel");
    const entrance = animateSpatial(panel, origin);
    if (entrance) overlay.animate([{ backdropFilter: "blur(0px)", backgroundColor: "transparent" }, {}], {
      duration: entrance.effect?.getTiming().duration ?? 320,
      easing: "ease-out",
    });
    if (!currentFocus || !overlay.contains(currentFocus)) overlay.focus({ preventScroll: true });

    return () => {
      entrance?.cancel();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
      if (!entrance || window.location.href !== locationAtOpen || !overlay.isConnected) return;

      // Preserve the closing frame after its React state has been cleared.
      const copy = overlay.cloneNode(true) as HTMLDivElement;
      const closingPanel = copy.firstElementChild;
      if (!(closingPanel instanceof HTMLElement)) return;
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      copy.removeAttribute("id");
      for (const element of copy.querySelectorAll("[id]")) element.removeAttribute("id");
      Object.assign(copy.style, { pointerEvents: "none", position: "fixed" });
      const parent = overlay.parentElement;
      queueMicrotask(() => {
        if (overlay.isConnected || window.location.href !== locationAtOpen) return;
        (parent?.isConnected ? parent : document.body).append(copy);
        const exit = animateSpatial(closingPanel, origin, true);
        if (!exit) {
          copy.remove();
          return;
        }
        copy.animate([{}, { backdropFilter: "blur(0px)", backgroundColor: "transparent" }], {
          duration: exit.effect?.getTiming().duration ?? 320,
          easing: "ease-out",
        });
        void exit.finished.then(() => copy.remove(), () => copy.remove());
      });
    };
  }, [headingId, props["aria-label"]]);

  return (
    <div
      {...props}
      ref={ref}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      className={["ddp-spatial-overlay", className].filter(Boolean).join(" ")}
      onKeyDown={event => {
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        if (event.key === "Escape") {
          event.preventDefault();
          onDismiss();
        } else if (event.key === "Tab") {
          const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(focusable)).filter(node => node.getClientRects().length);
          const first = controls[0];
          const last = controls.at(-1);
          const active = document.activeElement;
          if (!first || (event.shiftKey ? active === first || active === event.currentTarget : active === last)) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
          }
        }
      }}
    >
      {children}
    </div>
  );
}
