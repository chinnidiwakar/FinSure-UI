export interface BankDef {
  id: string;
  name: string;
  logo?: "svg" | "png";
  color?: string;
  abbr?: string;
  aliases?: string[];
}

export const BANKS: BankDef[] = [
  { id: "hdfc", name: "HDFC Bank", logo: "svg" },
  { id: "icici", name: "ICICI Bank", logo: "png" },
  { id: "axis", name: "Axis Bank", logo: "png" },
  { id: "kotak", name: "Kotak Mahindra Bank", logo: "svg" },
  { id: "sbi", name: "State Bank of India", logo: "png", aliases: ["state bank"] },
  { id: "yes", name: "Yes Bank", logo: "png" },
  { id: "idfc", name: "IDFC First Bank", logo: "png" },
  { id: "idbi", name: "IDBI Bank", logo: "png" },
  { id: "indusind", name: "IndusInd Bank", logo: "svg" },
  { id: "rbl", name: "RBL Bank", logo: "png" },
  { id: "federal", name: "Federal Bank", logo: "png" },
  { id: "citi", name: "Citibank", logo: "png" },
  { id: "hsbc", name: "HSBC", logo: "svg" },
  { id: "stanc", name: "Standard Chartered", logo: "svg", aliases: ["standard chartered"] },
  { id: "deutsche", name: "Deutsche Bank", logo: "svg" },
  { id: "dbs", name: "DBS Bank", logo: "svg" },
  { id: "amex", name: "American Express", logo: "svg", aliases: ["american express"] },
  { id: "bob", name: "Bank of Baroda", logo: "svg", aliases: ["baroda"] },
  { id: "boi", name: "Bank of India", logo: "svg" },
  { id: "bom", name: "Bank of Maharashtra", logo: "svg", aliases: ["maharashtra"] },
  { id: "pnb", name: "Punjab National Bank", logo: "svg", aliases: ["punjab national"] },
  { id: "canara", name: "Canara Bank", logo: "svg" },
  { id: "union", name: "Union Bank of India", logo: "svg" },
  { id: "central", name: "Central Bank of India", logo: "svg" },
  { id: "indian", name: "Indian Bank", logo: "svg" },
  { id: "iob", name: "Indian Overseas Bank", logo: "png", aliases: ["indian overseas"] },
  { id: "uco", name: "UCO Bank", logo: "svg" },
  { id: "karnataka", name: "Karnataka Bank", logo: "svg" },
  { id: "kvb", name: "Karur Vysya Bank", logo: "png", aliases: ["karur vysya"] },
  { id: "south_indian", name: "South Indian Bank", logo: "svg", aliases: ["south indian"] },
  { id: "saraswat", name: "Saraswat Bank", logo: "svg" },
  { id: "dcb", name: "DCB Bank", logo: "png" },
  { id: "csb", name: "CSB Bank", logo: "png" },
  { id: "cub", name: "City Union Bank", logo: "png", aliases: ["city union"] },
  { id: "tmb", name: "Tamilnad Mercantile Bank", logo: "png", aliases: ["tamilnad"] },
  { id: "allahabad", name: "Allahabad Bank", logo: "svg" },
  { id: "andhra", name: "Andhra Bank", logo: "svg" },
  { id: "corporation", name: "Corporation Bank", logo: "svg" },
  { id: "dena", name: "Dena Bank", logo: "svg" },
  { id: "syndicate", name: "Syndicate Bank", logo: "svg" },
  { id: "vijaya", name: "Vijaya Bank", logo: "svg" },
  { id: "united", name: "United Bank of India", logo: "svg" },
  { id: "obc", name: "Oriental Bank of Commerce", logo: "svg", aliases: ["oriental bank"] },
  { id: "laxmivilas", name: "Lakshmi Vilas Bank", logo: "svg", aliases: ["lakshmi vilas", "laxmi vilas"] },
  { id: "psb", name: "Punjab & Sind Bank", logo: "svg", aliases: ["punjab and sind", "punjab & sind"] },
  { id: "amazonpay", name: "Amazon Pay", logo: "png", aliases: ["amazon pay"] },
  { id: "phonepe", name: "PhonePe", logo: "svg" },
  { id: "paytm", name: "Paytm", logo: "png" },
  { id: "payzapp", name: "PayZapp", logo: "png" },
  { id: "mobikwik", name: "MobiKwik", logo: "svg" },
  { id: "freecharge", name: "Freecharge", logo: "svg" },
  { id: "lazypay", name: "LazyPay", logo: "svg" },
  { id: "simpl", name: "Simpl", logo: "svg" },
  { id: "zestmoney", name: "ZestMoney", logo: "svg" },
  { id: "sodexo", name: "Sodexo", logo: "png" },
  { id: "zaggle", name: "Zaggle", logo: "png" },
  { id: "sezzle", name: "Sezzle", logo: "svg" },
  { id: "airtel", name: "Airtel", logo: "svg", aliases: ["airtel payments"] },
  { id: "jio_money", name: "Jio Money", logo: "svg", aliases: ["jio money", "jiomoney"] },
  { id: "olamoney", name: "Ola Money", logo: "svg", aliases: ["ola money"] },
  { id: "scapia", name: "Scapia", color: "bg-[#FF5733]", abbr: "SCP" },
  { id: "groww", name: "Groww", color: "bg-[#00D09C]", abbr: "GRW" },
  { id: "zerodha", name: "Zerodha", color: "bg-[#387ED1]", abbr: "ZRD" },
  { id: "indmoney", name: "INDmoney", color: "bg-[#3C1A78]", abbr: "IND", aliases: ["ind money"] },
  { id: "pluxee", name: "Pluxee", color: "bg-[#0F9B8E]", abbr: "PLX" },
];

const BROKER_BRAND_LOGOS: Record<string, string> = {
  zerodha: "/brands/zerodha.svg",
  groww: "/brands/groww.png",
  indmoney: "/brands/indmoney.png",
};

const BRAND_MATCHERS: Array<{ needle: string; src: string; name: string }> = [
  { needle: "amazon", src: "/brands/amazon.png", name: "Amazon" },
  { needle: "amzn", src: "/brands/amazon.png", name: "Amazon" },
  { needle: "flipkart", src: "/brands/flipkart.png", name: "Flipkart" },
  { needle: "zerodha", src: "/brands/zerodha.svg", name: "Zerodha" },
  { needle: "kite", src: "/brands/zerodha.svg", name: "Zerodha Kite" },
  { needle: "groww", src: "/brands/groww.png", name: "Groww" },
  { needle: "indmoney", src: "/brands/indmoney.png", name: "INDmoney" },
  { needle: "swiggy", src: "/brands/swiggy.svg", name: "Swiggy" },
  { needle: "zomato", src: "/brands/zomato.svg", name: "Zomato" },
  { needle: "uber", src: "/brands/uber.svg", name: "Uber" },
  { needle: "netflix", src: "/brands/netflix.svg", name: "Netflix" },
  { needle: "spotify", src: "/brands/spotify.svg", name: "Spotify" },
  { needle: "apple", src: "/brands/apple.svg", name: "Apple" },
  { needle: "google", src: "/brands/google.svg", name: "Google" },
  { needle: "youtube", src: "/brands/youtube.svg", name: "YouTube" },
  { needle: "phonepe", src: "/brands/phonepe.svg", name: "PhonePe" },
  { needle: "paytm", src: "/brands/paytm.svg", name: "Paytm" },
  { needle: "airtel", src: "/brands/airtel.svg", name: "Airtel" },
  { needle: "jio", src: "/brands/jio.svg", name: "Jio" },
  { needle: "razorpay", src: "/brands/razorpay.svg", name: "Razorpay" },
  { needle: "starbucks", src: "/brands/starbucks.svg", name: "Starbucks" },
  { needle: "mcdonald", src: "/brands/mcdonalds.svg", name: "McDonald's" },
  { needle: "indigo", src: "/brands/indigo.svg", name: "IndiGo" },
  { needle: "bigbasket", src: "/brands/bigbasket.svg", name: "BigBasket" },
  { needle: "blinkit", src: "/brands/blinkit.png", name: "Blinkit" },
  { needle: "zepto", src: "/brands/zepto.png", name: "Zepto" },
  { needle: "cred", src: "/brands/cred.png", name: "CRED" },
  { needle: "makemytrip", src: "/brands/makemytrip.png", name: "MakeMyTrip" },
  { needle: "myntra", src: "/brands/myntra.png", name: "Myntra" },
  { needle: "nykaa", src: "/brands/nykaa.png", name: "Nykaa" },
  { needle: "bookmyshow", src: "/brands/bookmyshow.png", name: "BookMyShow" },
  { needle: "openai", src: "/brands/openai.png", name: "OpenAI" },
  { needle: "chatgpt", src: "/brands/openai.png", name: "OpenAI" },
  { needle: "anthropic", src: "/brands/anthropic.svg", name: "Anthropic" },
  { needle: "claude", src: "/brands/anthropic.svg", name: "Anthropic" },
  { needle: "github", src: "/brands/github.svg", name: "GitHub" },
].sort((a, b) => b.needle.length - a.needle.length);

export function resolveBrandLogo(label: string | null | undefined): { src: string; name: string } | null {
  const lower = (label ?? "").toLowerCase();
  if (!lower) return null;
  for (const entry of BRAND_MATCHERS) {
    if (lower.includes(entry.needle)) return { src: entry.src, name: entry.name };
  }
  const bank = resolveBank(label);
  const bankSrc = bankLogoSrc(bank);
  if (bank && bankSrc) return { src: bankSrc, name: bank.name };
  return null;
}

const MATCHERS: Array<[string, BankDef]> = BANKS.flatMap((b) => {
  const needles = [b.id.replace(/_/g, " "), b.name.toLowerCase(), ...(b.aliases ?? [])];
  return needles.map((n) => [n, b] as [string, BankDef]);
}).sort((a, b) => b[0].length - a[0].length);

export function resolveBank(
  institution: string | null | undefined,
  fallbackName?: string | null
): BankDef | null {
  const candidates = [institution, fallbackName].filter(Boolean) as string[];
  for (const raw of candidates) {
    const lower = raw.toLowerCase();
    for (const [needle, def] of MATCHERS) {
      if (lower.includes(needle)) return def;
    }
  }
  return null;
}

export function bankLogoSrc(def: BankDef | null): string | null {
  if (!def) return null;
  if (BROKER_BRAND_LOGOS[def.id]) return BROKER_BRAND_LOGOS[def.id];
  return def.logo ? `/banks/${def.id}.${def.logo}` : null;
}
