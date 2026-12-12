import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, parseFragment, serialize } from "parse5";
import translations from "../src/translations/en.json" with { type: "json" };

const origin = "https://pa.l0g.fr";
const articles = new Map(Object.entries({
  "/": "/en/",
  "/soutenir/": "/en/support/",
  "/rgpd/": "/en/privacy/",
  "/publications/grand-peage-facture/": "/en/publications/great-e-invoicing-toll/",
  "/posts/le-grand-peage-de-la-facture-2-147-plateformes-combien-de-tuyaux/": "/en/analysis/the-great-e-invoicing-toll-2-147-platforms-how-many-pipes/",
  "/posts/le-grand-peage-de-la-facture-4-qui-lit-vos-factures/": "/en/analysis/the-great-e-invoicing-toll-4-who-reads-your-invoices/",
  "/posts/le-grand-peage-de-la-facture-5-le-jour-ou-le-tuyau-casse/": "/en/analysis/the-great-e-invoicing-toll-5-when-the-pipe-breaks/",
  "/posts/le-grand-peage-de-la-facture-3-le-prix-du-gratuit/": "/en/analysis/the-great-e-invoicing-toll-3-the-price-of-free/",
  "/posts/le-grand-peage-de-la-facture-1-le-portail-ampute/": "/en/analysis/the-great-e-invoicing-toll-1-the-severed-public-portal/"
}));
const key = (s) => s.trim().replace(/\s+/g, " ");
const monthNames = new Map([
  ["janvier", "January"], ["février", "February"], ["mars", "March"], ["avril", "April"],
  ["mai", "May"], ["juin", "June"], ["juillet", "July"], ["août", "August"],
  ["septembre", "September"], ["octobre", "October"], ["novembre", "November"], ["décembre", "December"],
  ["janv.", "Jan"], ["févr.", "Feb"], ["avr.", "Apr"], ["juil.", "Jul"], ["sept.", "Sep"],
  ["oct.", "Oct"], ["nov.", "Nov"], ["déc.", "Dec"],
]);
const translate = (s) => {
  const id = key(s);
  const date = /^(\d{1,2}) ([\p{L}.]+)((?: \d{4})?(?:, \d{2}:\d{2})?)$/u.exec(id);
  if (date && monthNames.has(date[2])) return s.replace(date[2], monthNames.get(date[2]));
  if (Object.hasOwn(translations, id)) return s.replace(/\S(?:[\s\S]*\S)?/, () => translations[id]);
  const update = /^(.+) · (\d{2})\/(\d{2}) ↗$/.exec(id);
  if (!update || !Object.hasOwn(translations, update[1])) return s;
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(update[3]) - 1];
  return month ? `${translations[update[1]]} · ${Number(update[2])} ${month} ↗` : s;
};
const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const textAttrs = new Set(["aria-label", "alt", "placeholder", "title", "aria-description", "data-label"]);
const prose = new Set(["description", "og:description", "og:title", "og:image:alt", "twitter:description", "twitter:title", "twitter:image:alt"]);
const ignored = new Set(["script", "style", "code", "pre", "kbd"]);
const share = /^(?:https:\/\/(?:x\.com\/intent\/post|www\.linkedin\.com\/sharing\/share-offsite\/|www\.facebook\.com\/sharer\/sharer\.php)|mailto:)\?/;

function link(value, routes, title, page) {
  if (share.test(value)) {
    const url = new URL(value);
    for (const param of ["url", "u"]) if (url.searchParams.has(param)) url.searchParams.set(param, page);
    for (const param of ["text", "subject"]) if (url.searchParams.has(param)) url.searchParams.set(param, title);
    if (url.searchParams.has("body")) url.searchParams.set("body", `${title}\n\n${page}`);
    return url.href;
  }
  if (!/^(?:\/(?!\/)|https:\/\/(?:pa\.)?l0g\.fr\/)/.test(value)) return value;
  const url = new URL(value, origin);
  if (url.origin === "https://l0g.fr" && articles.has(url.pathname)) {
    url.pathname = articles.get(url.pathname);
    return url.href;
  }
  if (url.origin !== origin || !routes.has(url.pathname)) return value;
  url.pathname = "/en" + url.pathname;
  return value.startsWith("/") ? url.pathname + url.search + url.hash : url.href;
}

// Work only with rendered text and a small set of display attributes. Keep form
// values, ids, hashes, data payloads, scripts and the public evidence corpus intact.
export async function buildEnglish(dir) {
  const root = fileURLToPath(dir);
  const files = (await readdir(root, { recursive: true })).filter(file => file.endsWith(".html") && !file.startsWith("en" + sep));
  const route = file => "/" + file.split(sep).join("/").replace(/(^|\/)index\.html$/, "$1");
  const routes = new Set(files.map(route));
  const corpus = JSON.parse(await readFile(join(root, "api/corpus.json"), "utf8"));
  // Supply only the strings used by the interactive tool on this route.
  const tools = new Map([
    ["/", [["components/UseCaseNavigator.astro", "lib/answer-finder.ts"], [corpus.questions]]],
    ["/verifier-une-facture/", [["components/InvoiceVerifier.astro", "lib/invoice-verifier.ts", "lib/pdf-facturx.ts"], []]],
    ["/verifier-mon-outil/", [["components/ToolJourney.astro", "lib/tool-verifier.ts", "lib/journey-engine.ts",
      "components/PracticalRouter.astro", "lib/direct-routing.ts", "data/direct-routing-options.ts"], [corpus.journeys, corpus.platforms.platforms]]],
    ["/diagnostic/", [["components/DiagnosticEngine.astro", "lib/matcher.ts"], [corpus.platforms.platforms]]],
    ["/comparer/", [["components/CompareTool.astro", "lib/comparison.ts", "lib/explorer.ts", "lib/evidence.ts"],
      [corpus.platforms.platforms, corpus.platforms.research]]],
  ]);
  const messages = async ([sources, records]) => {
    const vocabulary = new Set();
    function collect(value) {
      if (typeof value === "string") vocabulary.add(key(value));
      else if (value && typeof value === "object") Object.values(value).forEach(collect);
    }
    collect(records);
    const code = (await Promise.all(sources.map(file => readFile(new URL("../src/" + file, import.meta.url), "utf8")))).join("\n");
    return Object.entries(translations).filter(([text]) => vocabulary.has(text) || code.includes(text));
  };
  for (const file of files) {
    const path = route(file);
    const page = origin + "/en" + path;
    const tree = parse(await readFile(join(root, file), "utf8"), { scriptingEnabled: false });
    const html = tree.childNodes.find(node => node.tagName === "html");
    const head = html.childNodes.find(node => node.tagName === "head");
    const title = translate(head.childNodes.find(node => node.tagName === "title").childNodes[0].value);
    const visit = (node) => {
      if (ignored.has(node.tagName)) return;
      if (node.nodeName === "#text") {
        node.value = translate(node.value);
        return;
      }
      if (attr(node, "data-lang-switch") !== undefined) {
        node.attrs.find(a => a.name === "href").value = path;
        node.attrs.find(a => a.name === "lang").value = "fr";
        node.childNodes[0].value = "FR";
        return;
      }
      for (const a of node.attrs ?? []) {
        if (node.tagName === "html" && a.name === "lang") a.value = "en";
        if (a.name === "href" && !attr(node, "hreflang")) a.value = link(a.value, routes, title, page);
        if (textAttrs.has(a.name)) a.value = translate(a.value);
        if (node.tagName !== "meta" || a.name !== "content") continue;
        const field = attr(node, "name") ?? attr(node, "property") ?? attr(node, "itemprop");
        if (prose.has(field)) a.value = translate(a.value);
        if (field === "og:locale") a.value = "en_GB";
        if (field === "alternateName") a.value = "PA Check e-invoicing";
        if (field === "og:url" || field === "url" || field === "item") a.value = link(a.value, routes, title, page);
      }
      node.childNodes?.forEach(visit);
      if (node.content) visit(node.content);
    };
    visit(tree);
    if (tools.has(path)) {
      // Inert text, only on the interactive pages. No remote translation
      // request, no dynamic script, and no document content leaves the device.
      const body = html.childNodes.find(node => node.tagName === "body");
      const template = parseFragment('<template id="english-messages"></template>').childNodes[0];
      const data = await messages(tools.get(path));
      template.content.childNodes.push({ nodeName: "#text", value: JSON.stringify(data), parentNode: template.content });
      template.parentNode = body;
      body.childNodes.push(template);
    }
    const target = join(root, "en", file);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, serialize(tree, { scriptingEnabled: false }));
  }
}
