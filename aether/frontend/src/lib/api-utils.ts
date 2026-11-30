import { createClient } from "@supabase/supabase-js";
import { ethers } from "ethers";
import axios from "axios";
import FormData from "form-data";

// ─── Supabase Admin Client ────────────────────────────────────────────────────
export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_KEY || ""
);

// ─── AI Signer ────────────────────────────────────────────────────────────────
let _aiSigner: ethers.Wallet | null = null;
export function getAISigner(): ethers.Wallet {
  if (!_aiSigner) {
    const key = process.env.AI_SIGNER_PRIVATE_KEY;
    if (!key) throw new Error("AI_SIGNER_PRIVATE_KEY not set");
    _aiSigner = new ethers.Wallet(key);
  }
  return _aiSigner;
}

export interface PlantTaxonomy {
  kingdom?: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
}

export function getErrorMessage(err: unknown, fallback = "Unknown error"): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return fallback;
}

export function isTree(plantName: string, commonNames: string[] = [], taxonomy: PlantTaxonomy = {}): boolean {
  const name = plantName.toLowerCase();
  
  // Non-tree generic exclusions
  const nonTreeExclusions = [
    "grass", "weed", "lawn", "moss", "fungus", "mushroom", "fern", "algae",
    "succulent", "cactus", "indoor plant", "houseplant", "flower", "rose", "tulip",
    "herb", "vegetable", "tomato", "potato", "lettuce", "onion"
  ];
  if (nonTreeExclusions.some(kw => name.includes(kw))) {
    return false;
  }

  // 1. Comprehensive list of known tree genera
  const treeGenera = [
    "ficus", "mangifera", "azadirachta", "moringa", "cocos", "phoenix", "quercus", "acer", "pinus",
    "betula", "fraxinus", "ulmus", "salix", "populus", "eucalyptus", "cedrus", "picea", "abies",
    "cupressus", "sequoia", "prunus", "malus", "citrus", "olea", "platanus", "acacia", "adansonia",
    "bambusa", "castanea", "fagus", "tilia", "juglans", "carya", "pyrus", "swietenia", "cedrela",
    "tectona", "dalbergia", "shorea", "pterocarpus", "santol", "alstonia", "jacaranda", "delonix",
    "albizia", "cassia", "erythrina", "bauhinia", "peltophorum", "spathodea", "tabebuia", "taxus",
    "thuja", "tsuga", "chamaecyparis", "larix", "pseudotsuga", "corylus", "carpinus", "sorbus",
    "crataegus", "ilex", "arbutus", "celtis", "syzygium", "terminalia", "artocarpus", "tamarindus",
    "cinchona", "hevea", "cinnamomum", "lagerstroemia", "melia", "mimusops", "polyalthia", "pterocarya"
  ];
  
  const genus = taxonomy?.genus?.toLowerCase() || name.split(" ")[0];
  if (treeGenera.includes(genus)) {
    return true;
  }

  // 2. Recognized tree botanical families
  const treeFamilies = [
    "pinaceae", "cupressaceae", "fagaceae", "betulaceae", "salicaceae", "oleaceae",
    "rosaceae", "lauraceae", "meliaceae", "dipterocarpaceae", "moraceae", "arecaceae",
    "combretaceae", "myrtaceae", "anacardiaceae", "bignoniaceae", "fabaceae", "rutaceae",
    "sapindaceae", "malvaceae", "araucariaceae", "taxaceae"
  ];
  const family = taxonomy?.family?.toLowerCase();
  if (family && treeFamilies.includes(family)) {
    return true;
  }
  
  // 3. Keywords in scientific name or common names that identify trees
  const treeKeywords = [
    "tree", "palm", "pine", "oak", "maple", "birch", "willow", "cypress", "spruce", "fir", "cedar",
    "redwood", "fig", "neem", "moringa", "mango", "bamboo", "ash", "elm", "beech", "walnut", "chestnut",
    "poplar", "eucalyptus", "baobab", "larch", "hemlock", "juniper", "yew", "alder", "magnolia", "cherry",
    "peach", "plum", "apple", "pear", "orange", "lemon", "lime", "avocado", "olive", "jacaranda",
    "banyan", "gulmohar", "mahogany", "teak", "rosewood", "sal tree", "peepal", "sacred fig", "deodar",
    "tamarind", "rubber tree", "ashoka", "sheesham", "jamun"
  ];
  
  if (treeKeywords.some(keyword => name.includes(keyword))) {
    return true;
  }
  
  if (commonNames.some(cn => {
    const cnLower = cn.toLowerCase();
    return treeKeywords.some(keyword => cnLower.includes(keyword));
  })) {
    return true;
  }
  
  return false;
}

// ─── Plant.id ─────────────────────────────────────────────────────────────────
export async function identifyPlant(base64Image: string) {
  const PLANT_ID_API_KEY = process.env.PLANT_ID_API_KEY;
  if (!PLANT_ID_API_KEY) throw new Error("Missing Plant.id API key");
  const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");
  
  console.log(`[Plant.id Request]: Initiating botanical identification (${(base64Data.length / 1024).toFixed(1)} KB payload)...`);
  
  const res = await axios.post(
    "https://api.plant.id/v2/identify",
    {
      images: [base64Data],
      modifiers: ["similar_images"],
      plant_details: ["common_names", "taxonomy", "wiki_description"],
    },
    {
      headers: { "Api-Key": PLANT_ID_API_KEY },
      timeout: 30000,
    }
  );
  const data = res.data;
  
  // Detailed Telemetry Logging of Raw Model Output
  console.log("[Plant.id Raw Model Output]:", JSON.stringify({
    is_plant: data.is_plant,
    is_plant_probability: data.is_plant_probability,
    suggestions_count: data.suggestions?.length || 0,
    top_suggestions: data.suggestions?.slice(0, 3).map((s: {
      plant_name?: string;
      probability?: number;
      plant_details?: { common_names?: string[]; taxonomy?: PlantTaxonomy };
    }) => ({
      plant_name: s.plant_name,
      probability: s.probability,
      common_names: s.plant_details?.common_names,
      taxonomy: s.plant_details?.taxonomy,
    })),
  }, null, 2));

  const isPlant = data.is_plant !== undefined ? data.is_plant : true;
  const isPlantProbability =
    data.is_plant_probability !== undefined
      ? data.is_plant_probability
      : isPlant
      ? 0.95
      : 0.1;
  const isValidPlant = isPlant && isPlantProbability >= 0.5;

  if (data.suggestions && data.suggestions.length > 0) {
    const top = data.suggestions[0];
    return {
      is_plant: isPlant,
      is_plant_probability: isPlantProbability,
      species: isValidPlant ? (top.plant_name || "Unknown") : "Non-Plant Object",
      probability: isValidPlant ? (top.probability || 0) : 0.0,
      common_names: top.plant_details?.common_names || [],
      taxonomy: top.plant_details?.taxonomy || {},
      all_suggestions: data.suggestions.slice(0, 3),
    };
  }
  return { 
    is_plant: isPlant, 
    is_plant_probability: isPlantProbability, 
    species: "Unknown", 
    probability: 0, 
    common_names: [], 
    taxonomy: {},
    all_suggestions: [] 
  };
}

// ─── Pinata IPFS ─────────────────────────────────────────────────────────────
export async function uploadImageToPinata(base64Image: string): Promise<string> {
  const PINATA_JWT = process.env.PINATA_JWT;
  if (!PINATA_JWT) return "ipfs://QmMockImagePlaceholder";
  try {
    const formData = new FormData();
    const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");
    formData.append("file", buffer, { filename: "proof.jpg", contentType: "image/jpeg" });
    const res = await axios.post(
      "https://api.pinata.cloud/pinning/pinFileToIPFS",
      formData,
      { headers: { ...formData.getHeaders(), Authorization: `Bearer ${PINATA_JWT}` } }
    );
    return `ipfs://${res.data.IpfsHash}`;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("Pinata image upload failed:", message);
    return "ipfs://QmFallbackProofPlaceholder";
  }
}

export async function uploadMetadataToPinata(metadata: object): Promise<string> {
  const PINATA_JWT = process.env.PINATA_JWT;
  if (!PINATA_JWT) return `ipfs://QmPlaceholder${Date.now()}`;
  try {
    const res = await axios.post(
      "https://api.pinata.cloud/pinning/pinJSONToIPFS",
      metadata,
      { headers: { "Content-Type": "application/json", Authorization: `Bearer ${PINATA_JWT}` } }
    );
    return `ipfs://${res.data.IpfsHash}`;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("Pinata metadata upload failed:", message);
    return `ipfs://QmFallback${Date.now()}`;
  }
}
