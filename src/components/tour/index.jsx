import React, { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SITE_TOUR, hasTour, tourOf } from "./tours";
import styles from "./tour.module.scss";

const PADDING = 6;

// Height of the top bar, which stays over the page
const BAR = 62;

// The part of the target that is on screen (below the top bar)
const rectOf = (selector) => {
  const element = selector ? document.querySelector(selector) : null;
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  const inBar = rect.bottom <= BAR;
  const top = inBar ? rect.top : Math.max(rect.top, BAR);
  const bottom = Math.min(rect.bottom, window.innerHeight - 4);
  if (bottom - top < 8) return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  return { top, left: rect.left, width: rect.width, height: bottom - top };
};

/** Guided tour overlay. Rendered once (in the main view); start it with startTour(). */
const Tour = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [index, setIndex] = useState(-1);
  const [rect, setRect] = useState(null);
  const [steps, setSteps] = useState([]);
  // a module tour that waits for its page to be on screen
  const [pending, setPending] = useState(null);
  const STEPS = steps;
  const step = index >= 0 ? STEPS[index] : null;

  const stop = useCallback(() => setIndex(-1), []);

  useEffect(() => {
    const onStart = (event) => {
      const tour = tourOf(event.detail?.id);
      setIndex(-1);
      if (tour.module) {
        setPending(tour);
      } else {
        setSteps(tour.steps);
        setIndex(0);
      }
    };
    window.addEventListener("genesetr:start-tour", onStart);
    return () => window.removeEventListener("genesetr:start-tour", onStart);
  }, []);

  // A page tour: open the page (with its example when the page would be
  // empty), wait for it, then keep the steps whose target this page has
  const { search } = useLocation();
  useEffect(() => {
    if (!pending) return undefined;
    if (pending.route !== pathname) {
      navigate(pending.example || pending.route);
      return undefined;
    }
    if (pending.example && !search && !pending.opened) {
      setPending({ ...pending, opened: true });
      navigate(pending.example);
      return undefined;
    }
    let attempts = 0;
    let timer = null;
    const begin = () => {
      attempts += 1;
      if (!document.querySelector('[data-tour="intro"], [data-tour="search"], [data-tour="datasets"], [data-tour="run"]') && attempts < 40) {
        timer = setTimeout(begin, 150);
        return;
      }
      // on a phone the settings are in a drawer: open it
      window.dispatchEvent(new CustomEvent("genesetr:open-settings"));
      // Pages with the settings sidebar have everything on screen at once;
      // the other pages load their parts, so every step is kept there
      // (a moment later, so that a drawer that just opened has its size)
      timer = setTimeout(() => {
        setSteps(
          pending.standalone ? pending.steps : pending.steps.filter((item) => item.always || !item.target || rectOf(item.target))
        );
        setIndex(0);
        setPending(null);
      }, 250);
    };
    timer = setTimeout(begin, 60);
    return () => clearTimeout(timer);
  }, [pending, pathname, search, navigate]);

  // Open the page a step belongs to
  useEffect(() => {
    if (step?.route && step.route !== pathname) navigate(step.route);
  }, [step, pathname, navigate]);

  // Find the target (it may appear a moment after a page change) and follow it
  useLayoutEffect(() => {
    if (!step) return undefined;
    let attempts = 0;
    let timer = null;
    let scrolled = false;
    const locate = () => {
      const element = step.target ? document.querySelector(step.target) : null;
      if (element && !scrolled) {
        scrolled = true;
        // a part taller than the window is shown from its top
        const tall = element.getBoundingClientRect().height > window.innerHeight * 0.7;
        element.scrollIntoView({ block: tall ? "start" : "nearest", inline: "nearest" });
      }
      const found = rectOf(step.target);
      setRect(found);
      attempts += 1;
      // a part of the page that is still loading appears a moment later
      if (!found && attempts < 40) timer = setTimeout(locate, 150);
    };
    setRect(null);
    timer = setTimeout(locate, 60);
    const onResize = () => setRect(rectOf(step.target));
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [step, pathname]);

  useEffect(() => {
    if (!step) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") stop();
      if (event.key === "ArrowRight") setIndex((i) => (i < STEPS.length - 1 ? i + 1 : -1));
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [step, stop]);

  if (!step) return null;

  const last = index === STEPS.length - 1;
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const CARD_W = Math.min(360, viewportW - 24);
  let cardStyle = { top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: CARD_W };
  if (rect) {
    const below = rect.top + rect.height + PADDING + 12;
    const placeBelow = below + 190 < viewportH;
    const left = Math.max(12, Math.min(rect.left, viewportW - CARD_W - 12));
    cardStyle = placeBelow
      ? { top: below, left, width: CARD_W }
      : { top: Math.max(12, rect.top - PADDING - 12 - 200), left: rect.left + rect.width + 16 + CARD_W < viewportW ? rect.left + rect.width + 16 : left, width: CARD_W };
    // Tall targets (the sidebar blocks): put the card beside them
    if (!placeBelow && rect.left + rect.width + 16 + CARD_W < viewportW) {
      cardStyle = { top: Math.max(12, Math.min(rect.top, viewportH - 230)), left: rect.left + rect.width + 16, width: CARD_W };
    } else if (!placeBelow && rect.width > CARD_W + 48) {
      // A target that fills the page (the result area): the card sits inside it
      cardStyle = { top: Math.max(12, Math.min(rect.top + 24, viewportH - 260)), left: Math.min(rect.left + rect.width, viewportW) - CARD_W - 24, width: CARD_W };
    }
  }

  return (
    <div className={styles.layer} role="dialog" aria-modal="true" aria-label={`Tour, step ${index + 1} of ${STEPS.length}`}>
      {rect ? (
        <div
          className={styles.spotlight}
          style={{
            top: rect.top - PADDING,
            left: rect.left - PADDING,
            width: rect.width + PADDING * 2,
            height: rect.height + PADDING * 2,
          }}
        />
      ) : (
        <div className={styles.dim} />
      )}
      <div className={styles.card} style={cardStyle}>
        <div className={styles.progress}>
          Step {index + 1} of {STEPS.length}
        </div>
        <h3>{step.title}</h3>
        <p>{step.text}</p>
        <div className={styles.buttons}>
          <button type="button" className={styles.link} onClick={stop}>
            {last ? "Close" : "Skip the tour"}
          </button>
          <span className={styles.spacer} />
          {index > 0 && (
            <button type="button" className={styles.secondary} onClick={() => setIndex(index - 1)}>
              Back
            </button>
          )}
          {!last && (
            <button type="button" className={styles.primary} autoFocus onClick={() => setIndex(index + 1)}>
              Next
            </button>
          )}
          {last && (
            <button type="button" className={styles.primary} autoFocus onClick={stop}>
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Start a guided tour from anywhere: the tour of the site, or with the route
 * of a module page the tour of that page (it opens the page first).
 */
export const startTour = (id) =>
  window.dispatchEvent(new CustomEvent("genesetr:start-tour", { detail: { id: typeof id === "string" ? id : SITE_TOUR } }));

export { hasTour };

export { Tour };
