/** @jest-environment node */
import { pageLoader } from "./lazyPage";

describe("pageLoader", () => {
  afterEach(() => {
    delete global.window;
  });

  test("resolves the named export as the default component", async () => {
    const Page = () => null;
    await expect(pageLoader(() => Promise.resolve({ GenePage: Page }), "GenePage")()).resolves.toEqual({
      default: Page,
    });
  });

  test("resolves the default export when no name is given", async () => {
    const Page = () => null;
    await expect(pageLoader(() => Promise.resolve({ default: Page }))()).resolves.toEqual({ default: Page });
  });

  test("a missing export is an error", async () => {
    await expect(pageLoader(() => Promise.resolve({}), "Nope")()).rejects.toThrow('no export "Nope"');
  });

  test("a failed chunk reloads the page once, then the error is passed on", async () => {
    const values = {};
    const reload = jest.fn();
    global.window = {
      sessionStorage: {
        getItem: (key) => (key in values ? values[key] : null),
        setItem: (key, value) => {
          values[key] = String(value);
        },
        removeItem: (key) => {
          delete values[key];
        },
      },
      location: { reload },
    };
    const failing = () => Promise.reject(new Error("Loading chunk 12 failed"));

    // first failure: reload, the promise stays pending
    let state = "pending";
    pageLoader(failing, "X")().then(
      () => (state = "resolved"),
      () => (state = "rejected")
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(state).toBe("pending");
    expect(reload).toHaveBeenCalledTimes(1);

    // second failure in the reloaded page: no loop, the error reaches the boundary
    await expect(pageLoader(failing, "X")()).rejects.toThrow("Loading chunk 12 failed");
    expect(reload).toHaveBeenCalledTimes(1);

    // a page that loads clears the flag again
    await pageLoader(() => Promise.resolve({ X: () => null }), "X")();
    expect(values["genesetr:chunk-reload"]).toBeUndefined();
  });

  test("without session storage the error is passed on", async () => {
    await expect(pageLoader(() => Promise.reject(new Error("offline")), "X")()).rejects.toThrow("offline");
  });
});
