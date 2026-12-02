"use client";

/**
 * ProX opening animation: the metallic X appears, holds, then zooms toward
 * the viewer and fades into the signed-in app (about 1.8 seconds).
 *
 * Adapted from the ProX Intro Developer Handoff. Timing, scale, easing and
 * colours are unchanged from the original prototype.
 *
 * - Plays once per account per browser tab (sessionStorage), right after
 *   sign-in. Refreshing and moving between pages don't replay it.
 * - Skipped when the device asks for reduced motion.
 * - Never blocks the app: if the logo can't load or the browser can't
 *   animate, the app shows straight away.
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Session key. Holds only the account id, never a token. */
export const introKey = (userId: string) => `prox:intro:v1:${userId}`;

/** Call on sign-out so the intro plays again on the next sign-in in this tab. */
export function clearIntro(userId: string) {
  try {
    window.sessionStorage.removeItem(introKey(userId));
  } catch {
    /* storage unavailable: sign-out still proceeds */
  }
}

/** Image attributes for the X, from `introLogoProps()` in `src/lib/introLogo.ts`. */
type LogoProps = { src: string; srcSet?: string; sizes?: string; width?: number | `${number}`; height?: number | `${number}` };

type Props = {
  children: ReactNode;
  /** The signed-in account's id, from the server-side profile check. */
  userId: string;
  logo: LogoProps;
};

/** Mount once, inside the signed-in app layout only (never on sign-in pages). */
export default function ProXIntro(props: Props) {
  return <IntroSession key={props.userId} {...props} />;
}

type Phase = "checking" | "playing" | "done";

function IntroSession({ children, userId, logo: logoImg }: Props) {
  const [phase, setPhase] = useState<Phase>("checking");
  const overlay = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLImageElement>(null);
  const playedThisMount = useRef(false);
  const seenKey = introKey(userId);

  // Decide before the browser paints: play, or go straight to the app.
  useLayoutEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(seenKey) === "1";
    } catch {
      /* storage unavailable */
    }
    setPhase(reduced || seen || playedThisMount.current ? "done" : "playing");
  }, [seenKey]);

  useEffect(() => {
    if (phase !== "playing" || !overlay.current || !logo.current) return;
    const el = overlay.current;
    const img = logo.current;
    let cancelled = false;
    let completed = false;
    let animations: Animation[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (cancelled || completed) return;
      completed = true;
      if (timer !== undefined) clearTimeout(timer);
      playedThisMount.current = true;
      try {
        window.sessionStorage.setItem(seenKey, "1");
      } catch {
        /* storage unavailable */
      }
      setPhase("done");
    };

    const start = () => {
      if (cancelled || completed) return;
      if (timer !== undefined) clearTimeout(timer);
      if (!img.naturalWidth || typeof el.animate !== "function") {
        finish();
        return;
      }
      animations = [
        img.animate(
          [
            { transform: "scale(.65)", opacity: 0 },
            { transform: "scale(1)", opacity: 1, offset: 0.28 },
            { transform: "scale(1)", opacity: 1, offset: 0.63 },
            { transform: "scale(13)", opacity: 0 },
          ],
          { duration: 1700, fill: "forwards", easing: "ease-in-out" },
        ),
        el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], {
          duration: 1800,
          fill: "forwards",
          easing: "linear",
        }),
      ];
      animations[1].onfinish = finish;
      timer = setTimeout(finish, 2000);
    };

    // Fail open: if the logo takes too long or fails, open the app instead.
    timer = setTimeout(finish, 1500);
    if (img.complete) start();
    else {
      img.addEventListener("load", start, { once: true });
      img.addEventListener("error", finish, { once: true });
    }

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) finish();
    };
    motion.addEventListener("change", onMotionChange);

    return () => {
      cancelled = true;
      if (timer !== undefined) clearTimeout(timer);
      animations.forEach((a) => a.cancel());
      img.removeEventListener("load", start);
      img.removeEventListener("error", finish);
      motion.removeEventListener("change", onMotionChange);
    };
  }, [phase, seenKey]);

  // Runs while the page HTML loads (before React starts): on a refresh after
  // the intro already played, show the app immediately instead of waiting.
  const skipScript = `(function(){var g=document.currentScript&&document.currentScript.parentElement;if(!g)return;var s=false;try{s=sessionStorage.getItem(${JSON.stringify(
    seenKey,
  )})==="1"}catch(e){}if(s||matchMedia("(prefers-reduced-motion: reduce)").matches)g.setAttribute("data-intro-skip","")})()`;

  return (
    <>
      <div className="prox-intro-gate" data-phase={phase} inert={phase === "playing"} suppressHydrationWarning>
        {phase === "checking" ? <script dangerouslySetInnerHTML={{ __html: skipScript }} /> : null}
        {children}
      </div>
      {phase === "checking" ? (
        <>
          <div className="prox-intro-splash prox-intro-cover" aria-hidden="true" />
          <noscript
            dangerouslySetInnerHTML={{
              __html: "<style>.prox-intro-gate{visibility:visible!important}.prox-intro-cover{display:none!important}</style>",
            }}
          />
        </>
      ) : null}
      {phase === "playing" ? (
        <div ref={overlay} className="prox-intro-splash" role="presentation" aria-hidden="true">
          {/* Official artwork, resized for the screen by Next's image optimiser. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={logo}
            src={logoImg.src}
            srcSet={logoImg.srcSet}
            sizes={logoImg.sizes}
            width={logoImg.width}
            height={logoImg.height}
            alt=""
            className="prox-intro-logo"
            loading="eager"
            fetchPriority="high"
          />
          <p className="prox-intro-tagline">THE YOUTH SPORTS ADVISOR</p>
        </div>
      ) : null}
    </>
  );
}
