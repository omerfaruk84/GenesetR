import { lazy } from "react";

// Set while the page reloads after a missing chunk, so it reloads only once.
const RELOAD_FLAG = "genesetr:chunk-reload";

const storage = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

/**
 * Loader of a page module for React.lazy: picks the named export (`name`) or
 * the default one.
 *
 * After a new release the file names of the old chunks no longer exist, so a
 * tab opened before the release cannot load a page it has not visited yet. The
 * first such failure reloads the page once (the new index.html names the new
 * chunks); a second failure is passed on to the error boundary of the page.
 */
export const pageLoader = (load, name = "default") => () =>
  load().then(
    (module) => {
      try {
        storage()?.removeItem(RELOAD_FLAG);
      } catch {
        // storage unavailable: nothing to clear
      }
      const component = module?.[name];
      if (!component) throw new Error(`The page module has no export "${name}"`);
      return { default: component };
    },
    (error) => {
      const store = storage();
      let reloaded = true;
      try {
        reloaded = !store || store.getItem(RELOAD_FLAG) === "1";
        if (!reloaded) store.setItem(RELOAD_FLAG, "1");
      } catch {
        reloaded = true;
      }
      if (!reloaded && typeof window !== "undefined" && window.location?.reload) {
        window.location.reload();
        // keep the fallback on screen until the page has reloaded
        return new Promise(() => {});
      }
      throw error;
    }
  );

/** React.lazy component of a page: `lazyPage(() => import("./x"), "XPage")`. */
export const lazyPage = (load, name = "default") => lazy(pageLoader(load, name));
