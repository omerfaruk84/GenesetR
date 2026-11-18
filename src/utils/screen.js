import { ROUTES } from "../common/routes";
import { atlasPath, readAtlasQuery } from "./atlas";
import { integratedPath, readIntegratedQuery } from "./integrated";
import { parseSymbols } from "./regulators";

/**
 * "In silico screen" (ROUTES.SCREEN): which knock-downs switch a gene
 * programme on or off. One page for three kinds of input:
 *   pathway  a gene set of the pathway atlas (Hallmark, Reactome, GO, CORUM, modules)
 *   list     the user's up / down gene lists
 *   de       a differential-expression result (Project my signature)
 * and two scopes: all knock-down datasets combined ("all", the consensus of
 * the integrated layer) or one dataset at a time ("one", the Gene signature
 * module). The page computes nothing of its own: it reuses the atlas pathway
 * tables, the integrated signature and hands lists to the other modules.
 */
export const SCREEN_INPUTS = ["pathway", "list", "de"];
export const SCREEN_SCOPES = ["all", "one"];

const paramsOf = (path) => {
  const index = path.indexOf("?");
  return index < 0 ? [] : path.slice(index + 1).split("&");
};

/**
 * In-app address of the page. The pathway parameters are those of the atlas
 * pathways tab (`lib`, `set`, `library`, `contexts`, `rows`), the list
 * parameters those of the integrated signature (`up`, `down`, `run`,
 * `contexts`, `rows`), so the two pages read each other's links.
 *   ?lib=hallmark&set=Cholesterol%20Homeostasis
 *   ?input=list&up=HMGCS1,HMGCR,LDLR&run=1
 *   ?input=list&scope=one&up=..
 *   ?input=de
 */
export const screenPath = ({
  input = "pathway",
  scope = "all",
  setLibrary = "",
  set = "",
  library = "",
  up = [],
  down = [],
  run = false,
  contexts,
  minContexts,
  rows,
} = {}) => {
  const chosen = SCREEN_INPUTS.includes(input) ? input : "pathway";
  const params = [];
  if (chosen !== "pathway") params.push(`input=${chosen}`);
  if (chosen !== "de" && scope === "one") params.push("scope=one");
  if (chosen === "pathway") {
    params.push(
      ...paramsOf(atlasPath({ tab: "pathways", setLibrary, set, library, contexts, rows })).filter((param) => param !== "tab=pathways")
    );
  } else if (chosen === "list") {
    params.push(
      ...paramsOf(integratedPath({ mode: "signature", up, down, run: run && scope !== "one", minContexts, rows })).filter(
        (param) => param !== "mode=signature"
      )
    );
  }
  return params.length > 0 ? `${ROUTES.SCREEN}?${params.join("&")}` : ROUTES.SCREEN;
};

/** The state held in an address of the page (`location.search`). */
export const readScreenQuery = (search) => {
  const params = new URLSearchParams(search || "");
  const input = SCREEN_INPUTS.includes(params.get("input")) ? params.get("input") : "pathway";
  const atlas = readAtlasQuery(search);
  const integrated = readIntegratedQuery(search);
  return {
    input,
    scope: input !== "de" && params.get("scope") === "one" ? "one" : "all",
    pathway: {
      setLibrary: atlas.setLibrary,
      set: atlas.set,
      library: atlas.library,
      contexts: atlas.contexts,
      rows: atlas.rows,
    },
    list: {
      up: integrated.up,
      down: integrated.down,
      run: integrated.run,
      minContexts: integrated.minContexts,
      rows: integrated.rows,
    },
  };
};

/**
 * Gene signature formula of up and down genes for the Gene signature module:
 * "A+B-C-D" (the module scores up genes minus down genes).
 */
export const signatureFormula = (up = [], down = []) => {
  const upList = parseSymbols(up);
  const downList = parseSymbols(down).filter((gene) => !upList.includes(gene));
  return upList.join("+") + downList.map((gene) => `-${gene}`).join("");
};
