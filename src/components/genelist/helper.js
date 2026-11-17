import { get } from '../../store/safeIdb';
import { SERVER_ADDRESS } from '../../store/api/config';

const isDevEnv = process.env.NODE_ENV !== "production";
const debugLog = (...args) => {
  if (isDevEnv) {
    console.log(...args);
  }
};

// Answers of this page visit: a name looked up once is not asked for again.
const resolvedNames = new Map();

/**
 * Approved symbol for each name that is not in the dataset: previous HGNC symbols and
 * unique aliases are translated by our own API (POST /api/v1/genes/resolve). Gene lists
 * are not sent to an outside service, and nothing is stored beyond the page visit.
 * Returns a Map name -> approved symbol (names without an answer are left out).
 */
async function getAliasesForGeneList(genes) {
  const aliases = new Map();
  const ask = [];
  for (const gene of genes) {
    if (resolvedNames.has(gene)) {
      const found = resolvedNames.get(gene);
      if (found) aliases.set(gene, found);
    } else {
      ask.push(gene);
    }
  }
  for (let start = 0; start < ask.length; start += 2000) {
    const part = ask.slice(start, start + 2000);
    try {
      const response = await fetch(`${SERVER_ADDRESS}/api/v1/genes/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ symbols: part }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const found = (await response.json()).symbols || {};
      for (const gene of part) {
        const symbol = found[gene] && found[gene] !== gene ? found[gene] : null;
        resolvedNames.set(gene, symbol);
        if (symbol) aliases.set(gene, symbol);
      }
    } catch (error) {
      debugLog(`Could not resolve gene names: ${error.message}`);   // the names then count as unknown
    }
  }
  return aliases;
}


async function checkGenes(currentGenes, isPerturbationList, cellLine, isGeneSignature, { drugMode = false } = {}){
  let notFound = [];
  let notExist = [];
  let notInPerturbSeq = [];
  //let found = []
  let suggestions =[]
  //let query = []
  

  let extension =  "_perturb";
  if(!isPerturbationList || isGeneSignature ) 
    extension = "_genes"
  let perturbDict = await get("geneList_" + cellLine + extension)
  debugLog("perturbDict"+ cellLine + extension , perturbDict)
  
  if (perturbDict && perturbDict.size > 0) { 
    let genes  = ""
      if(isGeneSignature)  
        genes = currentGenes.replace(/\s/g, '').split(/[+-]/).filter(gene => gene.length > 0);
      else
        genes = currentGenes.replace(/^\n+|\n+$/g, '').split("\n").filter(gene => gene.trim().length>0);
      
     
      notFound = genes.filter(gene => !perturbDict.has(gene));

      // Treatments of a drug dataset are checked against the dataset only:
      // drug ids are not gene symbols, so no HGNC or alias lookup.
      if (drugMode) {
        return {
          validatingGenes: false,
          isEmpty: currentGenes.length < 1,
          suggestions:
            notFound.length > 0
              ? [{ type: "Not among drugs", alias: [], genes: [{ hugoGeneSymbol: notFound }] }]
              : [],
        };
      }
      //found = genes.filter(gene => perturbDict.has(gene));
 
  
      
      let allGenes = await get("allHugoGenes");
      if (allGenes && allGenes.size > 0) {       
        notExist = notFound.filter(gene => !allGenes.has(gene));
        //console.log("notExist", notExist)
        notInPerturbSeq = notFound.filter(gene => allGenes.has(gene));
        //console.log("notInPerturbSeq", notInPerturbSeq)
      } else {
        notExist = notFound;
      }

      let notExist2 =[]
      let aliasExist =[]
      let aliasExist2 =[]

      let aliases = await  getAliasesForGeneList(notExist);
      //console.log("aliases", aliases)
      for(let i=notExist.length -1; i>-1; i--){
        //console.log("checking ", notExist[i])
        if(aliases.has(notExist[i])){
          //console.log("aliases.has(notExist[i])", notExist[i])
          //console.log("perturbDict", perturbDict.has(aliases.get(notExist[i])), aliases.get(notExist[i]))
          //If therer is an alias check perturb seq has alias of it
          if (!perturbDict.has(aliases.get(notExist[i]))){
            //console.log("!perturbDict.has(aliases[notExist[i]])", notExist[i])
            //alias does not exist among perturbseq so we should remove it or add it to notInPerturbSeq list
            //if(allGenes && allGenes.has(aliases.get(notExist[i]))){
              //console.log("allGenes.has(aliases[notExist[i]])", notExist[i])
              //This gene exists but not in perturbseq 
              notInPerturbSeq.push(notExist[i])
            //}                       
          }else {
            //then we have it in perturbseq data so offer to change it
            aliasExist.push(notExist[i])
            aliasExist2.push(aliases.get(notExist[i]))
            suggestions.push(
              {
                type : "SingleAlias",
                alias: aliases.get(notExist[i])  ,
                genes: [
                  {              
                    hugoGeneSymbol: notExist[i]          
                  },
                ],
              }
            )            

          }          
        }else {
          //No such a gene so needs to be deleted
          notExist2.push(notExist[i])
          suggestions.push(
            {
              type : "SingleNotExists",
              alias: [],
              genes: notExist[i],
            }
          )

        } 
        
        //console.log(suggestions,query )
      }
     
      if(notInPerturbSeq.length>0){
      //console.log("adding notInPerturbSeq", notInPerturbSeq)
        suggestions.push(
          {
            type : isPerturbationList? "Not among targets":"Not among detected",
            alias: [],          
            genes: [
              {              
                hugoGeneSymbol: notInPerturbSeq           
              },
            ],
          }
        )        

      }

      if(notExist2.length>2){
        //console.log("adding notInPerturbSeq", notInPerturbSeq)
          suggestions.push(
            {
              type : isPerturbationList? "Not exists targets":"Not exists detected", 
              alias:    [],        
              genes: [
                {              
                  hugoGeneSymbol: notExist2           
                },
              ],
            }
          )       
        }

        if(aliasExist.length>2){
          //console.log("adding notInPerturbSeq", notInPerturbSeq)
            suggestions.push(
              {
                type : isPerturbationList? "Alias targets":"Alias detected",
                alias: aliasExist2,                 
                genes: [
                  {              
                    hugoGeneSymbol: aliasExist
                  },
                ],
              }
            )      
          }

      }else {
        debugLog("Upps where is the list for genes?")
        suggestions = Error();
      }
  
  
      return {       
        validatingGenes: false,
        isEmpty:  currentGenes.length<1,   
        suggestions: suggestions,        
      };  
}
export {getAliasesForGeneList, checkGenes};
